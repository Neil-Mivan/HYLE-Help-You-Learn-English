# 运行 Vue 3 与 Java 本地版

本地开发版使用 Vue 3、Vite 和 Spring Boot。[仓库首页](README.md) 提供同一技术栈的 Windows x64 便携版下载。

构建需要 JDK 17+、Maven 3.9，以及带 npm 的 Node.js 22.12+。在项目根目录执行：

```shell
mvn clean package
java -jar target/hyle.jar
```

用浏览器打开 `http://127.0.0.1:4173/`，按 Ctrl+C 停止。Maven 会按 `frontend/package-lock.json` 安装依赖，运行 Vite，将编译好的 Vue 页面、脚本和样式打入 JAR。运行成品只需要 Java。启动时从当前目录读取 `.env.local`，也支持原有环境变量和网页输入的个人千问 Key。

修改界面时，可先运行 JAR，再在 `frontend/` 执行 `npm run dev`。开发服务器把 `/api` 转发到本机 4173 端口。开发预览使用独立端口及对应的浏览器存储。完成后在根目录重新执行 `mvn clean package`。

Windows 上构建一次后，双击 `launch.cmd` 可自动打开网页，在最后一个标签页关闭后退出。使用 `start.cmd` 可持续运行并查看日志。沿用相同地址和浏览器即可读取原有文章和笔记。

在项目根目录运行 `node configure-api.mjs`，或在 Windows 上双击 `configure-api.cmd`，可以更新 `.env.local` 里的千问 Key。模型和接口地址的默认值由 Java 的 `Settings` 提供。

构建后，在项目根目录执行 `node --test tests/backend-contract.mjs frontend/tests/reading.test.mjs frontend/tests/sentences.test.mjs`。接口测试使用本机模拟千问服务。界面测试用独立的 Chrome 浏览器会话验证导入、查词、高亮、复习、阅读位置和旧版学习记录。可用 `HYLE_BROWSER` 指定 Chromium 浏览器可执行文件，`JAVA_HOME` 指向 JDK 17+。

## 项目结构

```text
frontend/
  index.html                 页面入口
  src/
    main.js、App.vue         挂载 Vue、切换页面、恢复阅读位置
    views/                   文章库、阅读、翻译、生词本、我的
    components/              导入和配置弹窗、正文与高亮渲染
    composables/useLookup.js 划词、翻译缓存、笔记与收藏
    api.js                   请求后端、连接状态与本地翻译
    learning.js              读取、更新和保存学习记录
    learning/
      articles.js            文章解析、分词、提取选区上下文
      dictionary.js          离线词典与词形处理
      review.js              复习间隔、到期时间与掌握状态
    styles.css               页面样式与响应式布局
  tests/                     浏览器回归测试
src/main/java/org/hyle/
  HyleApplication.java       Spring Boot 入口
  ReadingApi.java            接口路由、请求校验与结果缓存
  ReadingService.java        翻译与分析规则、校验 AI 返回的原文
  QwenClient.java            调用千问、处理超时与分析模型切换
  Settings.java              环境变量、.env.local 与默认参数
  ApiFailure.java            接口错误与统一异常响应
  WebGuard.java              请求来源校验与响应头
  PageSessions.java          跟踪标签页连接、按配置自动退出
tests/                       Java 接口与 Windows 便携包测试
portable/                    便携版启动器、配置脚本与用户说明
pom.xml                      构建 Vue，将静态资源打入 Spring Boot JAR
```

### 从一次划词看前后端

1. [阅读页](frontend/src/views/ReaderView.vue) 将用户选中的文字位置交给 [useLookup.js](frontend/src/composables/useLookup.js)，提取原句并检查该选区的翻译缓存。
2. 缓存未命中时，[api.js](frontend/src/api.js) 根据连接状态选择本地词典、浏览器翻译或千问。使用千问时，前端将选区和原句发到 `POST /api/translate`。
3. [ReadingApi](src/main/java/org/hyle/ReadingApi.java) 校验请求，交给 [ReadingService](src/main/java/org/hyle/ReadingService.java) 判断是否需要语境分析，再由 [QwenClient](src/main/java/org/hyle/QwenClient.java) 调用模型。用户快速切换选区时，页面只展示当前选区的结果。
4. 点击「加入生词本」后，前端将单词、译义、原句和复习进度写入学习状态。[learning.js](frontend/src/learning.js) 将文章、笔记、高亮和生词一并保存在当前浏览器的 `localStorage` 中，沿用 `clear-reading-state-v1` 存储键。

## 开发者：构建 v0.2.0 Windows x64 便携版

在 Windows PowerShell 中运行：

```powershell
mvn clean package
powershell -NoProfile -ExecutionPolicy Bypass -File .\build-portable.ps1
```

脚本检查 JAR 版本和 Vue 静态文件，下载并校验指定版本的 Temurin 17 Windows x64 JRE，保留运行时许可证。它只打包运行所需文件，不读取本机的 Key 或学习数据。在 `dist/` 生成 ZIP 和同名 `.sha256`，不会覆盖已有发行包。旧 Node.js 版本的源码和构建脚本仍可在 `v0.1.0` 标签中找到。

发布前，把 ZIP 完整解压到一个新的测试目录，再运行 `node tests/portable-smoke.mjs "解压后含 START-HYLE.cmd 的文件夹路径"`。测试不继承系统 Java/Node 路径，不打开真实浏览器，验证包内启动器、Vue 静态资源、未配置 Key 的状态及断开后的自动退出。
