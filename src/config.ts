import type { SubscriptionSource } from './merger';

export interface Env {
  TOKEN: string;
  SUBSCRIPTIONS: string;
}

export interface SubscriptionConfig extends SubscriptionSource {}

/**
 * 获取订阅配置列表
 */
export function getSubscriptions(env: Env): SubscriptionSource[] {
  try {
    const config = JSON.parse(env.SUBSCRIPTIONS || '[]');
    return config.filter((sub: unknown) => {
      const s = sub as Record<string, unknown>;
      return s.name && s.url;
    });
  } catch {
    return [];
  }
}

/**
 * 获取指定名称的订阅
 */
export function getSubscriptionByName(env: Env, name: string): SubscriptionSource | undefined {
  const subs = getSubscriptions(env);
  return subs.find((s) => s.name === name);
}

/**
 * 验证 token
 */
export function validateToken(env: Env, token: string): boolean {
  return env.TOKEN === token;
}
