export interface ProxyConfig {
  name: string;
  type: string;
  server: string;
  port: number;
  [key: string]: unknown;
}

export interface ParsedSubscription {
  name: string;
  proxies: ProxyConfig[];
}

/**
 * 解析 Base64 编码的订阅内容
 */
function decodeContent(content: string): string {
  try {
    const trimmed = content.trim();
    // 检查是否已解码（包含 YAML/JSON 特征）
    if (trimmed.startsWith('proxies:') || trimmed.startsWith('{')) {
      return trimmed;
    }
    // 解码 Base64
    const decoded = atob(trimmed);
    return decoded;
  } catch {
    return content;
  }
}

/**
 * 解析单个代理节点
 */
function parseProxy(proxy: Record<string, unknown>): ProxyConfig {
  return {
    name: String(proxy.name || proxy['server'] || 'Unknown'),
    type: String(proxy.type || 'unknown'),
    server: String(proxy.server || ''),
    port: Number(proxy.port || 0),
    ...proxy,
  };
}

/**
 * 解析 YAML 格式的代理列表
 */
function parseYamlProxies(content: string): ProxyConfig[] {
  const proxies: ProxyConfig[] = [];
  const lines = content.split('\n');
  let inProxies = false;
  let currentProxy: Record<string, unknown> = {};
  let currentKey = '';
  let indent = 0;

  for (const line of lines) {
    const trimmed = line.trim();

    // 检测 proxies 块开始
    if (trimmed === 'proxies:') {
      inProxies = true;
      continue;
    }

    // 检测 proxies 块结束
    if (inProxies && trimmed && !line.startsWith(' ') && !line.startsWith('\t')) {
      inProxies = false;
    }

    if (!inProxies) continue;

    // 空行，保存当前代理
    if (!trimmed) {
      if (Object.keys(currentProxy).length > 0) {
        proxies.push(parseProxy(currentProxy));
        currentProxy = {};
      }
      continue;
    }

    // 解析键值对
    const match = line.match(/^(\s*)([^:]+):\s*(.*)$/);
    if (match) {
      const [, prefix, key, value] = match;
      const currentIndent = prefix.length;

      if (indent === 0) indent = currentIndent;

      // 如果是新代理（减少缩进），保存当前代理
      if (currentIndent < indent && Object.keys(currentProxy).length > 0) {
        proxies.push(parseProxy(currentProxy));
        currentProxy = {};
        indent = currentIndent;
      }

      currentKey = key.trim();
      let processedValue: unknown = value.trim();

      // 尝试解析为数字
      if (!isNaN(Number(processedValue)) && processedValue !== '') {
        processedValue = Number(processedValue);
      }
      // 尝试解析为布尔值
      else if (processedValue === 'true') {
        processedValue = true;
      } else if (processedValue === 'false') {
        processedValue = false;
      }

      currentProxy[currentKey] = processedValue;
    }
  }

  // 保存最后一个代理
  if (Object.keys(currentProxy).length > 0) {
    proxies.push(parseProxy(currentProxy));
  }

  return proxies;
}

/**
 * 解析 Clash 订阅内容
 */
export function parseClash(content: string): ParsedSubscription {
  const decoded = decodeContent(content);
  const proxies = parseYamlProxies(decoded);

  return {
    name: 'Clash Subscription',
    proxies,
  };
}
