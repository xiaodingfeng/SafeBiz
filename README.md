# SafeBiz - 智能企业费用审计与风控系统

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Python: 3.9+](https://img.shields.io/badge/python-3.9+-blue.svg)](https://www.python.org/downloads/)
[![React: 18](https://img.shields.io/badge/React-18-61DAFB.svg)](https://reactjs.org/)
[![FastAPI: 0.100+](https://img.shields.io/badge/FastAPI-0.100+-009688.svg)](https://fastapi.tiangolo.com/)

SafeBiz 是一款基于 AI 驱动的企业级费用审计系统。它结合了 OCR 识别、动态风控引擎以及 AI Copilot 助手，旨在帮助企业自动化处理报销单据，实时识别合规风险，并提供深度的财务数据洞察。

## 🌟 核心特性

- **🚀 极速 OCR 识别**: 支持批量上传发票（JPEG, PNG, PDF），自动提取金额、商户、日期及类别。
- **🛡️ 动态风控引擎**: 
  - 支持 **Python 表达式** 配置自定义审计逻辑。
  - 预置重复报销拦截、超额预警、特定商户黑名单等规则。
  - 全局系统规则与个人规则双重校验。
- **🤖 AI Copilot 财务助手**: 
  - 基于大模型的聊天对话，直接询问“本月风险拦截情况”、“异常支出分析”等。
  - 深度集成财务上下文，提供决策建议。
- **📊 管理员控制台**: 全局审计流水监控、用户库管理及系统级风控策略部署。
- **🔒 安全隔离**: 严格的租户/用户数据隔离，确保财务敏感数据的私密性。

## 📸 系统预览

| 1. 登录与注册 | 2. 极速发票上传识别 |
| :--- | :--- |
| ![login.png](demo/login.png) | ![2.png](demo/2.png) |
| **3. 审计报表详情** | **4. 风控中心配置** |
| ![3.png](demo/3.png) | ![4.png](demo/4.png) |
| **5. AI Copilot 助手** | **6. 管理全局审计** |
| ![5.png](demo/5.png) | ![1.png](demo/1.png) |

## 🛠 技术栈

- **前端**: React 18, Vite, TailwindCSS, React-Markdown, Hot-Toast
- **后端**: Python 3.9+, FastAPI, SQLAlchemy (ORM), Pydantic
- **数据库**: PostgreSQL (Docker 推荐), SQLite (仅限本地简单测试)
- **部署**: Docker, Docker Compose, Nginx

---

## 💻 本地开发指南 (推荐使用 Docker)

为了确保环境一致性并避免复杂的本地依赖配置，**强烈建议使用 Docker 容器化环境进行开发**。

### 前置要求
- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows/Mac) 或 Docker Engine (Linux)
- Docker Compose v2.0+

### 1. 克隆项目
```bash
git clone https://github.com/your-username/safebiz.git
cd safebiz
```

### 2. 配置环境变量
复制并修改配置文件：
```bash
cp .env.example .env
```
请编辑 `.env` 文件，填入您的 `SILICONFLOW_API_KEY` 和 `SECRET_KEY`。

### 3. 启动开发环境
使用 Docker Compose 一键启动所有服务（后端、前端、数据库）：
```bash
docker-compose up -d --build
```

服务启动后：
- **前端页面**: [http://localhost](http://localhost) (由 Nginx 托管)
- **API 文档 (Swagger)**: [http://localhost:8000/docs](http://localhost:8000/docs)
- **数据库**: PostgreSQL 运行在容器内

---

## ⚙️ 环境变量说明

项目根目录下需配置 `.env` 文件（或通过 `docker-compose.yml` 注入）：

| 变量名 | 描述 | 示例/占位符 |
| :--- | :--- | :--- |
| `SECRET_KEY` | JWT 签名密钥 (建议 32 位以上) | `YOUR_SUPER_SECRET_KEY` |
| `DATABASE_URL` | 数据库连接地址 | `postgresql://safebiz:safebiz123@db:5432/safebiz` |
| `SILICONFLOW_API_KEY` | SiliconFlow API Key (用于 AI 点评) | `sk-your-key-here` |
| `SILICONFLOW_MODEL` | 使用的 AI 模型 | `Qwen/Qwen2.5-7B-Instruct` |

---

## 📁 项目结构

```text
safebiz/
├── backend/            # FastAPI 后端核心
│   ├── app/
│   │   ├── routes/     # 接口路由 (Auth, Admin, Copilot, Expenses, Rules)
│   │   ├── models.py   # 数据库模型
│   │   ├── risk.py     # 风控引擎与校验逻辑
│   │   └── ai.py       # AI 集成逻辑
│   └── Dockerfile      # 后端镜像配置
├── frontend/           # React 前端
│   ├── src/
│   │   ├── components/ # 核心业务组件
│   │   └── api.js      # API 请求封装
│   └── Dockerfile      # 前端构建镜像配置
├── docker-compose.yml  # 整体编排配置
└── README.md
```

## 🤝 贡献指南

1. Fork 本项目
2. 创建特性分支 (`git checkout -b feature/AmazingFeature`)
3. 提交更改 (`git commit -m 'Add some AmazingFeature'`)
4. 推送到分支 (`git push origin feature/AmazingFeature`)
5. 开启 Pull Request

## 📄 开源协议

本项目采用 [MIT License](LICENSE) 协议。

---
*SafeBiz - 让每一笔费用审计都更智能、更安全。*
