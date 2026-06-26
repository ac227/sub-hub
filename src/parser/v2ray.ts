import type { ProxyConfig, ParsedSubscription } from './clash';

export interface VmessConfig {
  ver: string;
  ps: string;
  add: string;
  port: string;
  id: string;
  net: string;
  type: string;
  host: string;
  path: string;
  tls: string;
  aid: string;
}

/**
 * 解析 Base64 编码的内容
 */
function decodeBase64(content: string): string {
  try {
    const trimmed = content.trim();
    // 检查是否已解码（含任何非 ASCII 字符说明不是纯 Base64）
    if (!/^[\x20-\x7E]+$/.test(trimmed)) {
      return trimmed;
    }
    return atob(trimmed);
  } catch {
    return content;
  }
}

/**
 * 解析 vmess:// URI
 */
function parseVmess(uri: string, sourceName: string): ProxyConfig | null {
  try {
    const withoutPrefix = uri.replace('vmess://', '');
    const decoded = decodeBase64(withoutPrefix);

    let config: VmessConfig;
    try {
      config = JSON.parse(decoded);
    } catch {
      return null;
    }

    return {
      name: config.ps || `${config.add}:${config.port}`,
      type: 'vmess',
      server: config.add,
      port: parseInt(config.port, 10) || 443,
      uuid: config.id,
      alterId: parseInt(config.aid, 10) || 0,
      cipher: 'auto',
      network: config.net || 'tcp',
      tls: config.tls === 'tls' ? 'true' : 'false',
      'ws-path': config.path,
      'ws-headers': config.host ? { Host: config.host } : undefined,
      source: sourceName,
    };
  } catch {
    return null;
  }
}

/**
 * 解析 trojan:// URI
 */
function parseTrojan(uri: string, sourceName: string): ProxyConfig | null {
  try {
    const withoutPrefix = uri.replace('trojan://', '');

    // 解析 URL
    const urlMatch = withoutPrefix.match(/^([^@]+)@([^:]+):(\d+)(\?.*)?$/);
    if (!urlMatch) return null;

    const [, password, server, portStr, query] = urlMatch;
    const port = parseInt(portStr, 10) || 443;

    // 解析查询参数
    const params = new URLSearchParams(query || '');
    const sni = params.get('sni') || params.get('peer') || '';
    const allowInsecure = params.get('allowInsecure') || '0';
    const ws = params.get('type') === 'ws';

    const proxy: ProxyConfig = {
      name: `${server} (Trojan)`,
      type: 'trojan',
      server,
      port,
      password,
      sni: sni || server,
      'skip-cert-verify': allowInsecure === '1' ? true : false,
      source: sourceName,
    };

    if (ws) {
      proxy.network = 'ws';
      proxy['ws-path'] = params.get('path') || '/';
      const wsHost = params.get('host');
      if (wsHost) {
        proxy['ws-headers'] = { Host: wsHost };
      }
    }

    return proxy;
  } catch {
    return null;
  }
}

/**
 * 解析 ss:// URI (Shadowsocks)
 */
function parseShadowsocks(uri: string, sourceName: string): ProxyConfig | null {
  try {
    const withoutPrefix = uri.replace('ss://', '');
    const atIndex = withoutPrefix.indexOf('@');
    const hashIndex = withoutPrefix.lastIndexOf('#');
    const queryIndex = withoutPrefix.indexOf('?');

    // 提取信息
    const base64Part = withoutPrefix.substring(0, atIndex);
    const serverPart = withoutPrefix.substring(
      atIndex + 1,
      queryIndex > 0 ? queryIndex : undefined,
    );
    const hashPart =
      hashIndex > 0 ? decodeURIComponent(withoutPrefix.substring(hashIndex + 1)) : '';

    const decoded = decodeBase64(base64Part);
    const [method, password] = decoded.split(':');
    const [server, portStr] = serverPart.split(':');
    const port = parseInt(portStr, 10) || 443;

    return {
      name: hashPart || `${server}:${port}`,
      type: 'ss',
      server,
      port,
      cipher: method,
      password,
      source: sourceName,
    };
  } catch {
    return null;
  }
}

/**
 * 从纯文本订阅内容中解析所有代理
 */
export function parseV2ray(content: string, sourceName: string = 'V2ray'): ParsedSubscription {
  const decoded = decodeBase64(content);
  const lines = decoded
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l);
  const proxies: ProxyConfig[] = [];

  for (const line of lines) {
    let proxy: ProxyConfig | null = null;

    if (line.startsWith('vmess://')) {
      proxy = parseVmess(line, sourceName);
    } else if (line.startsWith('trojan://')) {
      proxy = parseTrojan(line, sourceName);
    } else if (line.startsWith('ss://')) {
      proxy = parseShadowsocks(line, sourceName);
    }

    if (proxy) {
      proxies.push(proxy);
    }
  }

  return {
    name: sourceName,
    proxies,
  };
}
