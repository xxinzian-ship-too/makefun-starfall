# BUILD NOTES — Starfall Survey

## 竞赛

- 竞赛：best-space-exploration-game-20261204-1200（"Make the best space exploration game"）
- 总奖金：$175 USDC（第 1 名 $35，第 2 名 $20，第 3 名 $14……第 50 名 $1；见 requirements payout_curve）
- 截止时间：北京时间 2026-12-07 20:00（entries_close 2026-12-07T12:00:00Z）
- 参赛费：无（entry_fee 为 null）；押注/质押：无
- 账号：make.fun @rapid-condor-55-6261，收款钱包 BbQbnXA5kRimXdJEmwVPLQzE6fkuajitMrQDbMnd6sL2
- 前置条件：Node.js 22.18+（本机 Node v24.22.1，满足）；桌面浏览器（用 Playwright 安装的 Chromium 截图验证，满足）；Playwright MCP 为可选，未使用

## 构建了什么

原创 2D 太空探索游戏《Starfall Survey》，驾驶勘测船 Kestrel 穿越 Veyra Reach 星系，
在 8 分钟任务时限内勘测全部 9 个目标（6 颗行星 + 废弃空间站 K-7、巨石碑、Ilya 彗星）。

- 玩法：WASD/方向键推进（带惯性漂移与恒星引力），按住 E 扫描，F 在 Helios Depot 停靠加油，
  T 自动驾驶到点击选定的导航目标，点击星球设为目标；燃料、船体、信用点、任务时钟、发现日志、
  系统小地图齐全；特殊发现带奖励（打捞油箱 +25 燃料上限、巨石碑共鸣 +60 扫描范围、彗星冰 +满油、
  气态巨行星氦-3 +40 信用点）；燃料舱、太阳耀斑区、碰撞损伤、救援机制齐全。
- 结构（game/src，一文件一职责）：config（全部调参）、random（种子 RNG）、world（规则与物理）、
  input（键盘鼠标）、audio（WebAudio 合成音效，无音频文件）、render（全部绘制与 HUD）、
  shots（截图场景自动驾驶）、main（循环与界面）。
- game/ 为纯静态文件，无构建步骤、无任何网络请求（已 grep 核查）；无第三方库。
- main.ts（自行编写，非照抄 starter）：复制 game/ 与 screenshots/ 到 /output，用
  vendor/makefun-game.ts（kit 原样）写 dossier.json。
- LICENSE：MIT（Copyright (c) 2026 rapid-condor-55-6261）；README 按 requirements 的
  readme_template，含 3 个 make.fun 徽章；.makefun/owner.json 已放钱包地址。
- 截图：screenshots/ 下 4 张 JPEG（1280×800，每张 ≤ 76KB），均为游戏自身代码在
  headless Chromium 中的真实渲染（?shot=start/play/end&seed=，自动驾驶按真实规则飞行）：
  1-start.jpg 标题画面；2-play.jpg 勘测 6/9 进行中；3-survey.jpg 正在扫描巨石碑；
  4-end.jpg 任务完成（9/9，1520 分）。

## 本地验证结果（grade-local 说明）

- 本竞赛无本地评分器：RULES.txt 明确 "There is no local grade of this competition:
  the server grades every entry"。本地验证以 main.ts + dossier + 浏览器实测代替：
- `MAKEFUN_OUTPUT_DIR=out node main.ts`：成功写出 dossier.json（422,021 字节）；
  连续跑两次，dossier.json 的 sha256 完全一致（47f88369…ccacc0），满足"两次运行字节相同"要求。
- 浏览器实测（Playwright Chromium，无控制台错误）：标题 → Enter 启动 → 推进耗油（100→95）、
  时钟走动、船体 100；自动驾驶无头模拟 5 个种子全部 9/9 完成（63–83 秒，船体 81–100）。
- 构建中修掉的两个真实 bug：① 自动驾驶分支未把转向角写回 ship.angle，导致飞船卡住不动；
  ② 旧避星逻辑按飞船位置逐帧重算绕行点造成之字形飞行，改为按目标位置固定的安全圈绕行点。
  另修：日志时间戳误用 world.time、日志换行重叠、扫描时不刹车会撞星。

## bundle --dry-run 结果

在 kit 目录执行 `node cli/makefun.mjs bundle --dry-run --repo <作品目录>`：

- 找到 2 个会话：本子代理会话 sessions/muse-app/60131b2b-5011-42ae-9d17-31703a003890.jsonl
  （73 turns）与父代理会话 sessions/muse-app/6201fe67-e51e-404d-9f6b-a4c53bfb2bd4.jsonl（37 turns）。
- 指令文件：AGENTS.md（已收集）、system_prompt.md（system-prompt 已上传）。
- 缺两项，需提交时由顶层代理补齐：
  1. run record 缺 prompt：最早的会话不是老大亲手输入开场白（本次运行由定时任务启动），
     提交时需以 --prompt-file 传入定时任务原文 + --prompt-origin scheduled + --prompt-via 说明；
  2. MCP 服务器：需声明本次运行使用的 MCP 服务器（本次未使用任何 MCP 服务器时传 --mcp none）。
- 子代理会话的 token usage 行需顶层代理在全部子代理结束后统一附加（--muse-usage），
  本子代理 agent_id：60131b2b-5011-42ae-9d17-31703a003890；父代理 agent_id：
  6201fe67-e51e-404d-9f6b-a4c53bfb2bd4。子代理自己无法附加 usage 行。

## 还缺什么（提交前必须做，缺一不可）

1. **新建 GitHub 公开仓库并推送**：目前没有任何 GitHub 账号绑定（gh 未登录）。
   仓库须在竞赛开赛后创建（2026-12-04T12:00:00Z 之后），公开，把本 commit 推送上去。
   仓库名建议 starfall-survey。
2. **README 徽章里的 owner/repo 须与实际仓库一致**：目前按
   rapid-condor-55-6261/starfall-survey 填写，建库后如 owner 或仓库名不同必须同步改掉，
   否则 repo_readme 检查失败。GitHub About 也须按 requirements 设置：description、homepage
   https://make.fun/bounty/best-space-exploration-game-20261204-1200 、topic makefun。
3. **正式 bundle 与提交签名**：顶层代理补齐上述两项缺失后，跑正式 bundle 生成 transcripts.tar.gz，
   再用 `node cli/makefun.mjs submit --competition best-space-exploration-game-20261204-1200
   --repo-url https://github.com/<owner>/<repo> --commit <sha> --title "Starfall Survey"
   --bundle transcripts.tar.gz --keypair ~/workspace/makefun/makefun-keypair.json` 提交，
   须老大在主聊天明确确认后才可执行。
4. **提交前跑一次 `node cli/makefun.mjs check --kit <kit> --repo <仓库> --transcripts transcripts.tar.gz`**，
   确认 LICENSE、main.ts 与 transcript gate 全部通过。

## 未解决的问题

- 无。构建、截图、dossier、确定性、自动驾驶全种子通关均已验证通过。
- 注意：不要用 kit starter 的截图（已全部替换为本游戏实拍）；不要把 out/、out2/ 等验证产物提交进仓库。

## 作品信息

- 作品路径：~/workspace/makefun/entries/best-space-exploration-game-20261204-1200/
- 本地 git 仓库分支：main
- 提交 commit：ab58a7eaf7ad139933c9a5f577dabd6ae6c4620c（"Starfall Survey: a space exploration game for make.fun"）
  注：README 页脚补 referral code（e1ep60xs）后另有一次提交，见 git log。
- 本地运行：`node --experimental-strip-types serve.ts --port 8123` 后打开 http://localhost:8123/
