# Resend 本地测试说明

## 已完成
- 已安装 OpenClaw 的 `resend` 技能
- 已配置用户环境变量 `RESEND_API_KEY`
- 已准备本地测试脚本：`email/send-test.mjs`

## 安装依赖
进入 `email/` 后执行：

```bash
npm install
```

## 测试发送（Resend 官方测试收件箱）
```bash
node send-test.mjs
```

默认参数：
- to: `delivered@resend.dev`
- from: `Acme <onboarding@resend.dev>`
- subject: `Resend 测试邮件`

## 自定义参数
```bash
node send-test.mjs "delivered@resend.dev" "Acme <onboarding@resend.dev>" "测试主题" "<p>测试正文</p>"
```

## 重要说明
1. `onboarding@resend.dev` 是 Resend 沙箱发件地址，通常只能投递到你的 Resend 账户邮箱或测试地址。
2. 如果要给真实外部邮箱发信，需要先在 Resend 后台验证你自己的域名。
3. 技能说明特别强调：Node SDK 不会直接 throw API 错误，要检查返回值里的 `error`。
4. 重试时要带 idempotency key，避免重复发送。
