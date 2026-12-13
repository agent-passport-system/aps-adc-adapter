# Third-party notices

Two files in this repository, kept in several copies, come from agentic-datacenter's `examples/command-gate-node/` (pinned at
`e51f9b9a0abfb69c5a2b879ac75672fa7a24fe20`), which is under the MIT License below. They keep their
`SPDX-License-Identifier: MIT` headers.

| File | Origin |
|---|---|
| `evidence/2026-11-29/adapter/adc-mandates.mjs`, the copy in `evidence/2026-12-12-reproduction/sdk-9.0.5/adapter/` and `adapter/adc-mandates.mjs` | `examples/command-gate-node/mandates.mjs`, unchanged |
| `evidence/2026-11-29/adapter/aps-adapter.mjs`, the copy in `evidence/2026-12-12-reproduction/sdk-9.0.5/adapter/` and `adapter/aps-adapter.mjs` | `examples/command-gate-node/adapter.mjs`, with one import changed and the APS finding reported both ways |

agentic-datacenter itself, which runs the scenarios, is under the Business Source License 1.1 and is not included here.
The decision records under `evidence/` are outputs of evaluation runs of it.

The `package.json` files under `evidence/` say `"license": "ISC"`. That is the npm init default, left as recorded so the
evidence matches its archive. Apart from the two MIT files above, the files in this repository are under the Apache
License 2.0 in `LICENSE`.

## MIT License (agentic-datacenter examples)

```
MIT License

Copyright (c) 2026 Stian Skogbrott

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
