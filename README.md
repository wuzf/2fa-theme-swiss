# Swiss Grid（瑞士网格）

**[在线体验此主题](https://2fa-themes.pages.dev/#swiss-for-2fa)**

用编号和细线组织大号验证码。可一键切换智能聚合与全部平铺，按服务或顺序快速查找。

![浅色桌面预览](preview.webp)

[查看手机深色预览](screenshots/mobile-dark.webp) · 截图使用模拟数据。

## 使用

编号沿阅读顺序排列。360 至 644 像素时使用双列数字网格，窄于 360 像素时回到单列。页尾是一排独立的项目链接。

- 电脑上，用顶部的两个视图按钮在智能聚合与全部平铺之间切换。序号随过滤结果更新。
- 平板上，卡片根据可用宽度自动换列。只有一个账号的组在宽屏横排，避免空列。
- 手机和平板在 1024 像素及以下用服务选择器，保留视图和排序按钮。

在 [2FA](https://github.com/wuzf/2fa) 2.0.0 及以上版本中，打开「外观与主题 → 导入主题」，选择 `dist/2fa-theme.zip`。导入后可先预览，再应用。

## 主题设置

在 2FA 的「外观与主题 → 主题设置」中可实时调整：

| 键名      | 类型      | 默认值        | 说明                                                               |
| --------- | --------- | ------------- | ------------------------------------------------------------------ |
| `accent`  | `select`  | `braun`       | 强调色：`braun`（博朗橙）、`cobalt`（克莱因蓝）、`ink`（纯黑水墨） |
| `numbers` | `boolean` | `true`        | 是否在卡片左上角显示 `01`、`02`… 等宽序号角标                      |
| `density` | `select`  | `comfortable` | 信息密度：`comfortable`（舒适）、`compact`（紧凑）                 |

## 本地开发与构建

```bash
# 启动合成 SDK 本地预览壳
npm run dev

# 代码格式化与检查
npm run format
npm run format:check

# 打包生成 dist/2fa-theme.zip
npm run build

# 使用 2FA 宿主校验包结构并运行完整测试套件
HOST_ROOT=../2fa npm run test:host
HOST_ROOT=../2fa npm test
```

## 许可协议

本项目基于 [MIT License](./LICENSE) 开源，衍生自 `2fa-theme-template`（详见 [NOTICE.md](./NOTICE.md) 与 [licenses/Template-MIT.txt](./licenses/Template-MIT.txt)）。

操作图标来自 Lucide，服务标志来自 Simple Icons。参见 [图标许可](licenses/Icons.txt)。
