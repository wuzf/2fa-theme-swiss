// The theme manifest. scripts/build.js adds the file list (sizes and SHA-256
// hashes of the real output bytes) and writes it as 2fa-theme.json.
export const theme = {
  themeApiVersion: 2,
  kind: "app",
  sdkApiVersion: 1,
  id: "swiss-for-2fa",
  name: "Swiss Grid（瑞士网格）",
  version: "1.0.0",
  minHostVersion: "2.0.0",
  author: "2FA Theme Contributors",
  description:
    "用编号和细线组织大号验证码。可一键切换智能聚合与全部平铺，按服务或顺序快速查找。",
  preview: "preview.webp",
  entry: "src/theme.js",
  styles: ["src/styles/tokens.css", "src/styles/theme.css"],
  capabilities: ["accounts", "host-flows", "preferences"],
  settings: [
    {
      key: "accent",
      type: "select",
      label: "强调色 / Accent",
      default: "braun",
      options: [
        { value: "braun", label: "博朗橙 / Braun orange" },
        { value: "cobalt", label: "克莱因蓝 / Swiss cobalt" },
        { value: "ink", label: "纯黑水墨 / Pure ink" },
      ],
    },
    {
      key: "numbers",
      type: "boolean",
      label: "序号角标 / Index numbers",
      default: true,
    },
    {
      key: "density",
      type: "select",
      label: "信息密度 / Density",
      default: "comfortable",
      options: [
        { value: "comfortable", label: "舒适 / Comfortable" },
        { value: "compact", label: "紧凑 / Compact" },
      ],
    },
  ],
};
