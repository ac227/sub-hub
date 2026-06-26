import type { ProxyConfig } from './parser/clash';
import type { ParsedSubscription } from './parser/clash';
import { parseClash } from './parser/clash';
import { parseV2ray } from './parser/v2ray';

export interface SubscriptionSource {
  name: string;
  url: string;
}

export interface MergeResult {
  success: boolean;
  proxies: ProxyConfig[];
  sources: { name: string; count: number; error?: string }[];
  totalCount: number;
  duplicateCount: number;
}

/**
 * 检测订阅内容格式
 */
function detectFormat(content: string): 'clash' | 'v2ray' | 'unknown' {
  const decoded = content.trim();

  // 已经是解码后的内容
  if (decoded.startsWith('proxies:')) {
    return 'clash';
  }

  // Base64 编码的内容
  try {
    const b64Decoded = atob(decoded);
    if (b64Decoded.startsWith('proxies:') || b64Decoded.startsWith('vmess://')) {
      return b64Decoded.startsWith('proxies:') ? 'clash' : 'v2ray';
    }
    // 多行格式检测
    const firstLine = b64Decoded.split('\n')[0].trim();
    if (
      firstLine.startsWith('vmess://') ||
      firstLine.startsWith('trojan://') ||
      firstLine.startsWith('ss://')
    ) {
      return 'v2ray';
    }
    if (firstLine.startsWith('proxies:')) {
      return 'clash';
    }
  } catch {
    // 不是有效的 Base64
  }

  return 'unknown';
}

/**
 * 获取单个订阅内容
 */
async function fetchSubscription(source: SubscriptionSource): Promise<{
  proxies: ProxyConfig[];
  error?: string;
}> {
  try {
    const response = await fetch(source.url, {
      headers: {
        'User-Agent': 'ClashForAndroid/2.5.12',
      },
    });

    if (!response.ok) {
      return { proxies: [], error: `HTTP ${response.status}` };
    }

    const content = await response.text();
    const format = detectFormat(content);

    let parsed: ParsedSubscription;

    if (format === 'clash') {
      parsed = parseClash(content);
    } else if (format === 'v2ray') {
      parsed = parseV2ray(content, source.name);
    } else {
      // 尝试两种格式
      try {
        parsed = parseClash(content);
        if (parsed.proxies.length === 0) {
          parsed = parseV2ray(content, source.name);
        }
      } catch {
        parsed = parseV2ray(content, source.name);
      }
    }

    // 为节点添加来源标记
    const proxies = parsed.proxies.map((p) => ({
      ...p,
      source: p.source || source.name,
    }));

    return { proxies };
  } catch (err) {
    const error = err instanceof Error ? err.message : 'Unknown error';
    return { proxies: [], error };
  }
}

/**
 * 合并多个订阅源
 */
export async function mergeSubscriptions(sources: SubscriptionSource[]): Promise<MergeResult> {
  const results = await Promise.all(
    sources.map(async (source) => {
      const result = await fetchSubscription(source);
      return {
        name: source.name,
        proxies: result.proxies,
        error: result.error,
      };
    }),
  );

  const allProxies: ProxyConfig[] = [];
  const sourcesInfo: MergeResult['sources'] = [];

  for (const result of results) {
    allProxies.push(...result.proxies);
    sourcesInfo.push({
      name: result.name,
      count: result.proxies.length,
      error: result.error,
    });
  }

  return {
    success: true,
    proxies: allProxies,
    sources: sourcesInfo,
    totalCount: allProxies.length,
    duplicateCount: 0,
  };
}

/**
 * 生成 Clash YAML 配置
 */
export function generateClashConfig(proxies: ProxyConfig[]): string {
  const lines: string[] = [
    'port: 7890',
    'socks-port: 7891',
    'allow-lan: false',
    'mode: rule',
    'log-level: info',
    'external-controller: 127.0.0.1:9090',
    '',
    'proxies:',
  ];

  for (const proxy of proxies) {
    lines.push(`  - name: "${proxy.name.replace(/"/g, '\\"')}"`);
    lines.push(`    type: ${proxy.type}`);

    if (proxy.server) lines.push(`    server: ${proxy.server}`);
    if (proxy.port) lines.push(`    port: ${proxy.port}`);

    // 根据类型添加特定字段
    switch (proxy.type) {
      case 'vmess':
        if (proxy.uuid) lines.push(`    uuid: ${proxy.uuid}`);
        if (proxy.alterId) lines.push(`    alterId: ${proxy.alterId}`);
        if (proxy.cipher) lines.push(`    cipher: ${proxy.cipher}`);
        if (proxy.network) lines.push(`    network: ${proxy.network}`);
        if (proxy.tls === 'true' || proxy.tls === true) lines.push(`    tls: true`);
        if (proxy['ws-path']) lines.push(`    ws-path: ${proxy['ws-path']}`);
        if (proxy['ws-headers']) {
          lines.push(`    ws-headers:`);
          for (const [k, v] of Object.entries(proxy['ws-headers'] as Record<string, string>)) {
            lines.push(`      ${k}: ${v}`);
          }
        }
        break;

      case 'trojan':
        if (proxy.password) lines.push(`    password: ${proxy.password}`);
        if (proxy.sni) lines.push(`    sni: ${proxy.sni}`);
        if (proxy['skip-cert-verify'])
          lines.push(`    skip-cert-verify: ${proxy['skip-cert-verify']}`);
        if (proxy.network === 'ws') {
          lines.push(`    network: ws`);
          if (proxy['ws-path']) lines.push(`    ws-path: ${proxy['ws-path']}`);
          if (proxy['ws-headers']) {
            lines.push(`    ws-headers:`);
            for (const [k, v] of Object.entries(proxy['ws-headers'] as Record<string, string>)) {
              lines.push(`      ${k}: ${v}`);
            }
          }
        }
        break;

      case 'ss':
        if (proxy.cipher) lines.push(`    cipher: ${proxy.cipher}`);
        if (proxy.password) lines.push(`    password: ${proxy.password}`);
        break;

      case 'http':
      case 'socks5':
        if (proxy.username) lines.push(`    username: ${proxy.username}`);
        if (proxy.password) lines.push(`    password: ${proxy.password}`);
        break;
    }

    lines.push('');
  }

  lines.push('proxy-groups:');
  lines.push('  - name: "Proxy"');
  lines.push('    type: select');
  lines.push('    proxies:');
  for (const proxy of proxies) {
    lines.push(`      - "${proxy.name.replace(/"/g, '\\"')}"`);
  }

  lines.push('');
  lines.push('rules:');
  lines.push('  - GEOIP,CN,DIRECT');
  lines.push('  - MATCH,Proxy');

  return lines.join('\n');
}
