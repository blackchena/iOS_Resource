// bcrypt 哈希工具模块
import bcrypt from 'bcryptjs';

const DEFAULT_ROUNDS = 10;

function buildGuideItem(title, subtitle = title) {
  return {
    uid: 'guide',
    title,
    subtitle,
    valid: false
  };
}

/**
 * 工具参数校验
 * @param {string} input - 待哈希的明文
 * @returns {{strategy: 'reject'|'handle', items?: Array}}
 */
export function validate(input) {
  if (!input || input.trim() === '') {
    return {
      strategy: 'reject',
      items: [buildGuideItem('⚠️ 请输入待哈希的文本')]
    };
  }

  return { strategy: 'handle' };
}

/**
 * 使用 bcryptjs 生成 bcrypt 哈希。
 * @param {string} input - 待哈希的明文
 * @returns {Promise<Array<AlfredItem>>} Alfred 列表项数组
 */
export async function handle(input) {
  const validation = validate(input);
  if (validation.strategy === 'reject') {
    return validation.items;
  }

  try {
    const hash = await bcrypt.hash(input, DEFAULT_ROUNDS);

    return [{
      uid: 'bcrypt-hashed',
      title: `🔐 ${hash}`,
      subtitle: `bcrypt 哈希（cost factor: ${DEFAULT_ROUNDS}），按回车复制结果`,
      arg: hash,
      valid: true
    }];
  } catch (error) {
    return [{
      uid: 'error',
      title: '⚠️ bcrypt 哈希失败',
      subtitle: error.message,
      valid: false
    }];
  }
}

// 兼容旧接口
export const run = handle;
