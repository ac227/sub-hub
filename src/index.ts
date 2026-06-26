import { mergeSubscriptions, generateClashConfig, type SubscriptionSource } from './merger';
import { getSubscriptions, getSubscriptionByName, validateToken } from './config';

export interface Env {
  TOKEN: string;
  SUBSCRIPTIONS: string;
}

const CACHE_TTL = 60 * 5; // 5 minutes cache

/**
 * 生成响应
 */
function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data, null, 2), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': `public, max-age=${CACHE_TTL}`,
    },
  });
}

function textResponse(content: string, status = 200): Response {
  return new Response(content, {
    status,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': `public, max-age=${CACHE_TTL}`,
    },
  });
}

function forbiddenResponse(): Response {
  return new Response('Forbidden', { status: 403 });
}

function notFoundResponse(message: string): Response {
  return jsonResponse({ error: message }, 404);
}

/**
 * 主入口
 */
export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathParts = url.pathname.split('/').filter(Boolean);

    // 验证 token（路径第一个部分为 token）
    if (pathParts.length < 1) {
      return forbiddenResponse();
    }

    const token = pathParts[0];
    if (!validateToken(env, token)) {
      return forbiddenResponse();
    }

    const action = pathParts[1];

    // GET /{token}/list - 列出所有订阅源
    if (action === 'list') {
      const subs = getSubscriptions(env);
      return jsonResponse({
        total: subs.length,
        subscriptions: subs.map((s) => ({
          name: s.name,
          url: s.url,
        })),
      });
    }

    // GET /{token}/sub - 返回合并后的订阅
    if (action === 'sub' || !action) {
      const subs = getSubscriptions(env);

      if (subs.length === 0) {
        return notFoundResponse('No subscriptions configured');
      }

      // 检查是否有指定订阅名称
      const name = url.searchParams.get('name');
      let targetSubs: SubscriptionSource[] = subs;

      if (name) {
        const sub = getSubscriptionByName(env, name);
        if (!sub) {
          return notFoundResponse(`Subscription "${name}" not found`);
        }
        targetSubs = [sub];
      }

      try {
        const result = await mergeSubscriptions(targetSubs);

        if (result.proxies.length === 0) {
          return notFoundResponse('No proxies found in subscriptions');
        }

        const clashConfig = generateClashConfig(result.proxies);

        return textResponse(clashConfig);
      } catch (err) {
        const error = err instanceof Error ? err.message : 'Unknown error';
        return jsonResponse(
          {
            error: 'Failed to merge subscriptions',
            details: error,
          },
          500,
        );
      }
    }

    // GET /{token}/info - 返回订阅统计信息
    if (action === 'info') {
      const subs = getSubscriptions(env);

      try {
        const result = await mergeSubscriptions(subs);

        return jsonResponse({
          totalProxies: result.totalCount,
          duplicateCount: result.duplicateCount,
          sources: result.sources,
        });
      } catch (err) {
        const error = err instanceof Error ? err.message : 'Unknown error';
        return jsonResponse(
          {
            error: 'Failed to fetch subscription info',
            details: error,
          },
          500,
        );
      }
    }

    return notFoundResponse('Invalid endpoint');
  },
};
