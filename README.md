# Codex Pulse · Codex 用量统计

今天跑了多少 Token？这周哪天用得最多？**Codex Pulse** 从本机 Codex 日志汇总用量，可以按天、小时或每 15 分钟查看消耗，比较模型、缓存命中率和预估 API 费用。Windows 解压即用，无需 API Key，无需上传会话。

**想查套餐还剩多少额度、什么时候重置？** 打开 [Codex 官方用量页](https://chatgpt.com/codex/settings/usage)，或在 Codex CLI 会话中输入 `/status`。本地看板统计 Token，无法直接换算出套餐剩余百分比。[查看中文查询指南](使用说明.md)

[**下载 Windows x64 版**](https://github.com/ghostme98/codex-pulse/releases/latest/download/Codex-Pulse-windows-x64.zip) · [发行记录](https://github.com/ghostme98/codex-pulse/releases) · [从源码运行](#从源码运行) · [MIT 许可证](LICENSE)

![Codex Pulse 单日看板，显示每小时用量、峰值和用量构成](docs/day.png)

*模拟数据示例 · 当天共使用 8.20M Token，其中 10:00–11:00 用量最高，约 1.01M。点击「15 分钟」可以进一步查看这一个小时内的分布。*

## Windows 快速开始

1. 从 [最新发行版](https://github.com/ghostme98/codex-pulse/releases/latest) 下载 `Codex-Pulse-windows-x64.zip`，解压后双击 `Codex Pulse.exe`。Windows x64 版已包含运行环境。
2. 默认浏览器会自动打开本机看板。在右上角选择今天、近 3 天、近 7 天或近 30 天。
3. 点击每日对比条、明细表的日期或顶部日历，切换到当天的 **每小时** 或 **15 分钟** 视图。

页面每 15 秒刷新一次。关闭所有看板页面约 5 分钟后，本机服务自动退出。发行版未做数字签名，可在 PowerShell 用 `Get-FileHash .\Codex-Pulse-windows-x64.zip` 与同一发行版的 `SHA256SUMS.txt` 核对。

## 在看板上能查什么

| 想了解什么 | 在哪里看 |
| --- | --- |
| 最近哪一天用得最多？ | 切换到多日视图，最长的绿色条对应峰值日。可查看各天占比和预估费用。 |
| 一天里哪个时段最忙？ | 选中日期，在「时间分布」里切换小时或 15 分钟，折线图和柱状图都支持定位峰值。 |
| 输入有多少命中了缓存？ | 查看缓存读取卡片和明细中的命中率。构成图可以切换是否计入缓存。 |
| 不同模型各用了多少？ | 在「用量明细」中选择「按模型」。右上角可导出当前维度的完整 CSV。 |
| 如果按 API 计费要多少钱？ | 点击「API 费用估算」查看各模型的计价项和覆盖率，可自行调整美元兑人民币汇率。 |

<details>
<summary>查看近 7 天对比图（模拟数据）</summary>

![按天对比 Token 用量、API 等值费用与周期占比](docs/week.png)

</details>

## 从源码运行

使用 Python 3.11 或更新版本，在项目根目录执行以下命令。日常运行只依赖标准库。

```sh
python app.py
```

还没有 Codex 日志？执行 `python demo.py` 即可在独立端口预览模拟数据。演示模式使用临时目录，不会读取你的真实会话。

| 参数 | 作用 |
| --- | --- |
| `--no-browser` | 仅启动服务，在终端输出访问地址 |
| `--port 57321` | 指定端口。传入 `0` 让系统分配空闲端口 |
| `--idle 300` | 设置空闲退出秒数。设为 `0` 可关闭自动退出 |

## 数据和隐私

- **范围**　只读取当前用户 `~/.codex/sessions` 和 `~/.codex/archived_sessions` 下的 JSONL 日志。如果设置了 `CODEX_HOME`，则从该目录读取。看板为空时，先确认本机有包含 `token_count` 的会话记录。
- **本机处理**　服务仅监听 `127.0.0.1`。网页接收时间、模型和汇总指标，不返回对话正文或会话 ID。分享截图和 CSV 前请自行检查其中的用量信息。
- **计数**　按系统本地时间划分自然日。每个会话计算累计值的增量，跳过重复上报和可识别的继承历史。缓存读取包含在输入中，推理包含在输出中。1M 等于 100 万 Token。
- **估算**　费用按 [内置单价](pricing.py) 估算，缺少单价或完整计数的用量会单独标注。单价和汇率不会自动联网更新。实际账单、套餐额度和其他设备的使用情况请以账户记录为准。

更多细节见 [使用说明](使用说明.md)。这是独立的社区项目，与 OpenAI 无隶属关系。

## 开发与测试

运行基于模拟数据的单元测试，无需安装第三方包。

```sh
python -B -m unittest discover -s tests -v
```

可选的界面测试需要 Node.js、Playwright 和 Chrome。先运行 `python demo.py --no-browser`，然后在另一个终端执行以下命令，把 `PORT` 换成演示服务输出的端口。

```sh
npm install --no-save --package-lock=false playwright
node tests/ui.cjs PORT
node tests/day_ui.cjs PORT
```

在 Windows x64 上构建单文件程序、附带许可的发行包和校验文件，输出到 `dist/` 目录。仅需 EXE 时可省略 `--release`。

```powershell
python -m pip install -r requirements-build.txt
python build.py --dist dist --release
```

欢迎提交问题或改进。报告统计差异时，请提供操作系统、复现步骤和脱敏的模拟计数，请勿上传原始会话日志、账号凭据或密钥。
