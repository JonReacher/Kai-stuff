# Signal Forge

[All games](../../README.md) · [Start playing](#start-playing) · [Controls](#controls) · [Source](docs/MODDING.md#where-to-edit)

A Game Boy Advance business sim set in Port Ember. Start with a desk, a few GPUs and a cafe willing to show your demo. Decide which markets to serve, what to automate and how much trust to risk for a bigger payday.

**[Download SignalForge.gba](SignalForge.gba?raw=1)** · [Modding and build guide](docs/MODDING.md)

![Title screen](docs/title.png) ![Office with a training run in progress](docs/office.png)

![Branching research map](docs/research.png) ![Wire relay puzzle](docs/relay.png)

## Start playing

Open `SignalForge.gba` in [mGBA](https://mgba.io/) or another GBA emulator. It's a standalone 256 KiB ROM with 32 KiB SRAM. No network, account or external assets required. The business and its AI models are simulated locally.

1. Press **A**. Pick a founder with Up/Down and a company color with Left/Right. Enter a name or press **START** for Ember AI.
2. Pick **Models → Chat → Train**. Pressing A three times from the office starts the default build. The model ships automatically. The top right of the office shows your expected net cash per cycle.
3. Press **SELECT** in the office. Buy **Code tokens** to open a second market or **GPU pooling** to serve more clients. To automate upgrades, follow GPU pooling to **Batch queue**. Each requires only its first rank to open the path.
4. Visit **Press** for your first permanent choice. Check **Goals** to claim milestone rewards. Try **Deals** for extra cash before taking out a loan.
5. Use **START → Field guide** whenever you want a breather. Business time stops on the pause and guide screens.

To continue an existing company, replace the ROM and keep your `SignalForge.sav` battery save. Use **Continue** on the title screen.

The game keeps one company. It saves automatically every 30 business seconds. **START → Save now** writes immediately. Keep the emulator's battery save next to your ROM or in its configured save folder. Each save alternates between two records for recovery after an interrupted write. Founding another company replaces the active save.

## Controls

| Screen | Controls |
|---|---|
| Office | D-pad moves, A opens, SELECT jumps to research, L or R opens the regional network |
| Most menus | A confirms, B goes back, START pauses |
| Models | A opens a design or finds its research node, L renames a product, SELECT opens auto training or finds its unlock |
| Design | Left/Right changes a part or the live price, R compares forecasts, A starts a run on Train |
| Research | D-pad moves through the web, A buys a rank, L/R jumps four columns, SELECT shows totals |
| Crew | A hires, L lets a worker go, Left/Right on Culture changes policy |
| Compute | A buys, borrows, repays or cancels training. Left/Right sets the training share |
| Deals | A signs a contract, SELECT drops the current one |
| Ledger | L/R cycles through expenses, history and rival standings |
| Network | L/R or Up/Down changes region. Left/Right chooses a site. A opens its building options |
| Goals | A opens milestones, L/R jumps six rows, A claims a reward |
| Name entry | A types, B deletes, SELECT goes back, START accepts |

## Build a company your way

**Founders.** The Scientist starts with 65 RP and a research bonus. The Engineer has extra GPU capacity and cheaper models. The Pitch ace has more cash and longer ad campaigns. The Steward starts with high trust and cheaper borrowing.

**Products.** Launch Chat, Code, Canvas, Echo, Medic or Pilot. Each market has a preferred architecture and dataset. Matching either gives 5 score. A small Fast model is cheap to serve. A Hybrid model with Private data can command a premium. Compare the **R** forecast before committing. It assumes enough GPU and time to reach demand. Training changes parts when the model ships. Prices change immediately, including the launch price of a first model in training. At level 35 you can still refit a product.

**Revenue.** A cycle lasts 60 seconds at normal speed. Each served account earns $1k on Basic, $2k on Pro or $4k on Elite per cycle. Higher prices reduce demand. Open products generate research and trust. Payroll, rack power, office rent and interest come out at settlement. An emergency grant rescues a company with negative cash, at the cost of downsizing.

**Research.** There are 90 nodes and 270 ranks. Follow links from the left. Selecting a node highlights its incoming paths. Dots mark missing prerequisites. Some junctions take either parent and some require both. Each rank adds the main effect. The second rank also grants a one-time secondary bonus. The icons match the totals screen. Gold totals have reached their limit. Spending RP on unlocks early can be more useful than maxing out the first column.

**Automation.** Research Batch queue, then press SELECT in Models. Toggle any live products and set your reserve. At the end of each cycle, the scheduler rotates between eligible products and starts one affordable upgrade with its existing parts. It protects the reserve plus three cycles of current losses. Turn a product off if you want to train a custom version manually.

**Expansion.** Each hour opens a new region with six sites. A site requires a matching product at the listed level. Field labs boost that product and accelerate training, showrooms attract clients, and data hubs increase compute and reduce risk. Only one crew can build at a time. The 36 choices are permanent and optional.

**Reputation.** Overloaded servers hurt trust. Elite pricing and public data increase incident risk. Auditors, research and a shorter workweek help. Morale affects research and training. Every 12 cycles brings new market trends and a league result. The first 26 quarters also have newspaper stories with permanent choices. Unanswered stories remain available. Resolve them oldest first.

**Side projects.** Take timed contracts, collect 36 milestones or play three optional arcade games while the business runs.

| Challenge | How to play | Reward |
|---|---|---|
| Cache run | Catch blue data and gold stars, avoid pink bugs, press A for a shield and hold L/R to boost | Cash |
| Wire relay | Connect IN to OUT. A rotates clockwise and L reverses the rotation | RP and progress on a training run |
| Code audit | Find four digits in eight tries. Green counts exact hits and gold counts misplaced digits. Repeats are allowed | Trust and morale |

Wins build fame and mastery. Each 100 XP adds a mastery level up to 10. Cache mastery raises cash rewards, relay mastery adds passive RP and every fourth audit level restores an extra point of trust each cycle.

## The $100M Club

The wealth goal requires **$100M valuation, at least 60 trust, and three consecutive profitable cycles**. Valuation is 100 times average sales over the last six cycles. Cash, grants, loans and contract payouts don't count as sales.

The reachable market grows over time. Before global access, a maximum of 40 accounts per market at $4k each across six products gives a $96M valuation ceiling. Global accounts open in cycle 301, after five hours of active game time. The clock runs during business menus and arcade games, pauses after two minutes without input, and stays stopped while the system is off. You can keep playing after reaching the goal.

Scripted balance tests reached the goal in 302–367 active minutes. Play time varies with strategy, pauses and emulator speed. A first human playthrough may take longer.
