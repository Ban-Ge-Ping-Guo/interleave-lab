# Interleave Lab

After downloading and extracting the repository, open the [new workspace](studio/index.html) in your browser. Let each thread read once, then check whether a final value of 2 is still reachable. The [original interface](index.html) and [architecture diagram](studio/architecture.html) also open locally.

[中文指南](README.zh-CN.md)

![interleave-lab in the browser](docs/preview.jpg)

Explore a lost update, enumerate every valid ordering, then send a replayable witness to a teammate. The browser is an offline state explorer. The optional Node runner executes that witness in actual worker threads.

## Try it

Open `index.html` locally in a modern browser. The UI is in Chinese. Click both highlighted **load** instructions. Both registers hold zero and none of the six remaining paths can reach 2. Click **补全失败路径** to finish an example. Click a step number to rewind or **回放** to replay. Compare **原子加样例**. Click **导出回放** to save JSON. Use **导入 JSON** to open [the included trace](examples/lost.json).

Edit the script, initial value and expected final value. **应用并枚举** starts a new run. An applied run remains active until a new one validates. Each line starts with a unique name (ASCII letter then up to 11 letters, digits or underscores).

```text
Writer: load, add 1, store
Other: atomic -1
```

Every thread owns one register. `load` reads shared x, `add n` adjusts the register, `store` publishes it and `atomic n` changes x in one checkpoint. Load before using the register. A JSON replay records the program and an ordered prefix such as `["Writer:1","Other:1"]`. Step indices are one-based within the named thread.

## Design & verification

- `core.js` validates the program and replay, computes one transition and memoizes suffix histograms by program counters, registers and shared value. Each edge contributes its entire suffix count as a BigInt. Following only children containing a chosen final value reconstructs a witness. Counts describe orders, not scheduler probabilities.
- `app.js` drives the controls. `ui.js` handles local file exchange. `workers.js` releases one Node worker at a time, uses Atomics on shared Int32 memory and checks each response against the model. The bounded arithmetic fits signed 32 bits.
- With Node 20+, run `node --test` and `node workers.js examples/lost.json` in this directory. Expect 6 steps ending at 1 with target 2. A mismatch with the reference model fails the command. A reproduced lost update is a successful replay. A prefix prints `complete: false`. Tests repeat the failing trace ten times, check the 18/20 failure count and atomic repair, and reject invalid orderings.

## Scope

Use for coursework, small regression fixtures or interactive incident reports. Sequential consistency, one shared integer, 2–4 threads, ≤24 checkpoints, input integers within ±1,000,000. At 50,000 cached states or 180,000 histogram entries the explorer enforces resource limits and refuses oversized runs. Browser imports are limited to 100,000 bytes. No arbitrary source execution, locks, weak memory or production scheduling guarantees.

Possible extensions include multiple named cells, a shortest failing-prefix search and checkpoint adapters for native test harnesses.
