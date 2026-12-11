# Bilibili Comment Exporter

用于导出哔哩哔哩（Bilibili）全站各页面评论区的浏览器用户脚本。支持视频页、动态流、动态/图文详情页（Opus）、专栏、番剧与 UP 主空间等任意带有评论区的页面，点击评论区头部或工具栏中的「导出评论」即可抓取一级评论与楼中楼回复并保存为 CSV 文件。

[![GitHub Repo stars](https://img.shields.io/github/stars/Noctyn/bilibili-comment-exporter?style=flat-square)](https://github.com/Noctyn/bilibili-comment-exporter) [![GitHub repo size](https://img.shields.io/github/repo-size/Noctyn/bilibili-comment-exporter?style=flat-square)](https://github.com/Noctyn/bilibili-comment-exporter) [![GitHub last commit](https://img.shields.io/github/last-commit/Noctyn/bilibili-comment-exporter?style=flat-square)](https://github.com/Noctyn/bilibili-comment-exporter) [![GitHub license](https://img.shields.io/github/license/Noctyn/bilibili-comment-exporter?style=flat-square)](https://github.com/Noctyn/bilibili-comment-exporter/blob/main/LICENSE) [![GitHub top language](https://img.shields.io/github/languages/top/Noctyn/bilibili-comment-exporter?style=flat-square)](https://github.com/Noctyn/bilibili-comment-exporter)
---

## 功能特性

- **全站评论区通用导出**：不仅支持普通视频（`type=1`），还支持动态页（`t.bilibili.com` / 动态流卡片，如 `type=17` / `11`）、图文/Opus、专栏（`cv` / `type=12`）、番剧/影视（`ep` / `ss`）、音频（`au` / `type=14`）及任意 `type:oid` 评论区，支持按热度或发布时间排序并抓取楼中楼。
- **UP 主批量导出**：支持在 UP 主空间页按页批量抓取多部投稿评论，并合并为单个 CSV 文件。
- **评论区内置入口 + 页面原生集成**：自动识别新版 `<bili-comments>` Shadow DOM 与旧版评论区，在评论区标题栏右侧注入「导出评论」按钮（在视频页同时保留工具栏入口，在空间页保留关注栏入口）；界面采用 B 站配色与视觉规范（`#FB7299` 主题色、细边框卡片、下划线标签页），自适应页面深浅色模式，并持久化保存上一次的导出配置。
- **内置 Wbi 签名**：自动获取 `img_key` 与 `sub_key` 计算接口签名，避免请求返回 `-403`。
- **兼容主流表格软件**：导出文件包含 UTF-8 BOM 头，使用 Excel 或 WPS 直接打开无中文乱码。
- **内置统计看板**：导出完成后自动统计并展示 IP 属地 Top 5、LV1–LV6 等级分布及性别比例。

---

## 界面预览

| 视频工具栏入口 | 空间页入口 | 动态 / 图文评论区入口 |
| :---: | :---: | :---: |
| ![视频工具栏入口](assets/视频工具栏入口.png) | ![空间页入口](assets/空间页入口.png) | ![动态 / 图文评论区入口](assets/评论区与动态入口.png) |

| 控制面板 | 导出进度 | 数据看板 |
| :---: | :---: | :---: |
| ![控制面板](assets/控制面板.png) | ![导出进度](assets/导出进度.png) | ![数据看板](assets/数据看板.png) |

---

## 安装

请先在浏览器中安装用户脚本管理器：[Tampermonkey](https://www.tampermonkey.net/)（推荐）或 [Violentmonkey](https://violentmonkey.github.io/)。

随后通过以下任一渠道安装脚本：

- [Greasy Fork 安装地址](https://greasyfork.org/zh-CN/scripts/582735)
- [GitHub Raw 直链安装](https://raw.githubusercontent.com/Noctyn/bilibili-comment-exporter/main/bilibili_comment_exporter.user.js)

> 如果你已安装 **Bilibili-Evolved**，推荐使用原生组件版：**[Noctyn/Bilibili-Evolved](https://github.com/Noctyn/Bilibili-Evolved)**（[组件源码](https://github.com/Noctyn/Bilibili-Evolved/tree/master/registry/lib/components/video/export-comment)），可在「设置 → 组件 → 添加 → 输入链接」中粘贴直链 `https://raw.githubusercontent.com/Noctyn/Bilibili-Evolved/master/registry/dist/components/video/export-comment.js` 一键导入。

---

## 使用说明

### 全站评论区导出（视频 / 动态 / 图文 / 专栏 / 番剧等）

1. 打开任意带有评论区的 B 站页面：
   - **视频页**：`https://www.bilibili.com/video/BV...`（可在视频下方操作栏或评论区标题栏点击「导出评论」）
   - **动态页 / 动态流**：在 `https://t.bilibili.com/...`、空间动态或 `/opus/...` 图文页展开任意一条动态的评论区，点击评论区标题栏右侧的「导出评论」，面板会自动填入该动态对应的真实 `type:oid`
   - **专栏 / 番剧 / 音频及其他页面**：打开 `/read/cv...`、`/bangumi/play/ep...` 等页面，在评论区标题栏点击「导出评论」，或直接在面板中输入链接 / ID（也支持直接输入 `type:oid`，例如 `17:967717348014293017`）
2. 在面板「评论导出」页签确认识别到的目标类型标签，并配置导出参数：
   - **排序方式**：热度优先 / 时间优先
   - **抓取范围**：是否包含楼中楼回复
   - **数量上限**：主评论最大抓取条数（留空表示不限制）
   - **请求间隔**：默认 `500` ms（数据量较大时建议适当调高，以降低触发风控的概率）
3. 点击「开始导出」，面板将实时显示抓取进度与运行日志。
4. 抓取完成后自动下载 CSV 文件，并切换至数据统计视图。

### UP 主空间批量导出

1. 打开目标 UP 主的空间主页（`https://space.bilibili.com/...`）。
2. 点击昵称旁操作区的「导出评论」按钮，面板将切换至「UP主批量」标签页并自动填入 Mid。
3. 设置抓取的投稿页数（默认 `3` 页，每页 30 个视频）及其他过滤条件。
4. 点击「开始批量导出」，脚本将按顺序逐一抓取视频评论，完成后合并导出为单个 CSV 文件。

> **提示**：按住面板标题栏可拖拽调整位置，按 `Esc` 键关闭面板。排序方式、楼中楼开关及请求间隔等配置均保存在本地 `localStorage` 中，下次打开自动生效。

---

## 导出字段说明

导出的 CSV 字段结构与命令行工具 `blblcd` 保持一致：

| 字段名称 | 类型 | 说明 | 示例 |
| :--- | :--- | :--- | :--- |
| `bvid` | String | 视频 BV 号（非视频评论区为目标标识，如 `cv...`、`dyn_...`、`type17_...`） | `BV1xxxxxxxxx` |
| `upname` | String | 评论者用户名 | `用户A` |
| `sex` | String | 评论者性别 | `男` / `女` / `保密` |
| `content` | String | 评论正文内容 | `精彩的视频！` |
| `pictures` | String | 评论附带图片 URL（多张图片以 `;` 分隔） | `https://i0.hdslb.com/...` |
| `rpid` | Number | 当前评论 ID | `243795113873` |
| `oid` | Number / String | 评论区主体 ID（视频为 AVID，动态/专栏等为对应业务 `oid`） | `993635655530436` |
| `mid` | Number | 评论者 UID | `123456` |
| `parent` | Number | 父评论 ID（一级评论为 `0`，子评论为对应父评论 ID） | `0` |
| `fans_grade` | Number | 是否佩戴粉丝勋章（`0`：未佩戴，`1`：已佩戴）* | `1` |
| `ctime` | Number | 评论发布时间戳（秒） | `1718314584` |
| `like` | Number | 评论获赞数 | `256` |
| `level` | Number | 评论者当前等级（`0`–`6`） | `5` |
| `location` | String | 评论者 IP 属地（需登录状态） | `北京` |

*\*注：具体粉丝勋章等级位于原始接口返回数据的 `member.fans_detail.medal_level` 字段。*

---

## 开发与测试

项目采用 **零外部依赖** 设计，源码按职责拆分为 `src/` 多模块与独立 CSS，通过内置 Node 脚本拼装为未混淆的单文件发布产物 `bilibili_comment_exporter.user.js`（兼容 Greasy Fork 审核与 GitHub Raw 自动更新）：

```bash
npm run build        # 从 src/ 重新生成 bilibili_comment_exporter.user.js
npm run check:build  # 校验发布产物是否与 src/ 源码一致
npm test             # 等价于 node --test "test/*.test.js"（含构建同步校验）
```

测试全程离线运行。`test/harness.mjs` 会在加载阶段将脚本末尾的 `init()` 替换为内部函数导出，并注入最小化的 `document`、`localStorage` 与 `fetch` 桩对象，用于对签名计算、错误分类、并发控制、样式令牌及任务取消逻辑进行断言。

```text
bilibili-comment-exporter/
├── assets/                             # 图标与文档截图资源
├── bilibili_comment_exporter.user.js   # 发布产物（由 npm run build 生成，供脚本管理器直接加载）
├── scripts/
│   └── build.mjs                       # 零依赖 Node 拼装脚本
├── src/
│   ├── meta.js                         # ==UserScript== 元信息头
│   ├── index.js                        # 启动初始化与 SPA 路由监听
│   ├── core/
│   │   ├── exporter.js                 # 状态管理、日志合批、统计与抓取编排
│   │   └── page-entry.js               # 全站工具栏与 Shadow DOM 评论区入口注入
│   ├── ui/
│   │   ├── panel.js                    # 控制面板构建、主题同步与设置持久化
│   │   └── dashboard.js                # 导出完成后的 IP / 等级 / 性别数据看板
│   ├── utils/
│   │   ├── crypto.js                   # MD5、BV/AV 转换与 Wbi 签名
│   │   ├── api.js                      # 限速器、并发重试、Wbi Key 缓存与 B 站 API
│   │   ├── target.js                   # 全站评论区目标解析与页面上下文识别
│   │   └── csv.js                      # CSV 转义、分块构建、下载与文件名清理
│   └── styles/
│       ├── panel.css                   # 主面板、工具栏、看板与 Toast 样式
│       └── shadow-entry.css            # <bili-comments> Shadow DOM 入口样式
├── test/
│   ├── build.test.js                   # 源码与发布产物一致性校验
│   ├── entry.test.js                   # 入口注入稳定性与水合时序测试
│   ├── harness.mjs                     # 测试装载器（最小 DOM / fetch 桩）
│   ├── logic.test.js                   # 纯函数、限速、API 与抓取流程测试
│   ├── style.test.js                   # CSS 令牌、暗色主题与关键类名校验
│   └── ui.test.js                      # 面板构建、日志合批与端到端测试
├── package.json                        # 构建与离线测试脚本配置
├── LICENSE                             # MIT 开源许可证
└── README.md                           # 项目说明文档
```

---

## 相关项目

- **Bilibili-Evolved 原生组件版**：[Noctyn/Bilibili-Evolved](https://github.com/Noctyn/Bilibili-Evolved)（[组件源码](https://github.com/Noctyn/Bilibili-Evolved/tree/master/registry/lib/components/video/export-comment) · [直链导入](https://raw.githubusercontent.com/Noctyn/Bilibili-Evolved/master/registry/dist/components/video/export-comment.js)）— 原生适配 BE 侧边功能面板、明暗主题与自定义主题色

本脚本的接口调用逻辑与 CSV 字段定义参考自 [WShihan](https://github.com/WShihan) 开发的跨平台命令行工具 [blblcd](https://github.com/WShihan/blblcd)（基于 Go 编写，底层接口文档参考 [bilibili-API-collect](https://github.com/SocialSisterYi/bilibili-API-collect)）。两者导出的 CSV 数据结构一致，可直接互通使用。

- `blblcd` 仓库：[GitHub](https://github.com/WShihan/blblcd) | [Codeberg](https://codeberg.org/wsh233/blblcd)

---

## 免责声明

1. 本项目仅供个人学习、研究与技术交流使用，请勿用于任何商业或非法用途。
2. 使用本工具时请遵守哔哩哔哩（Bilibili）用户协议及相关法律法规。因高频请求、滥用工具导致的账号异常或其他后果，由使用者自行承担。
