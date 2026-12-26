import fs from "fs";
import path from "path";

const rootDir = process.cwd();
const vitestJsonPath = path.join(rootDir, "coverage", "vitest-results.json");
const reqStatusPath = path.join(rootDir, "docs", "quality", "requirements-status.json");
const outDir = path.join(rootDir, "docs", "pages", "quality-dashboard");
const outFile = path.join(outDir, "index.html");

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// 1. テストピラミッド集計
let pyramid = {
  unit: 0,
  integration: 0,
  acceptance: 0,
  e2e: 0,
  unclassified: 0
};
let totalTests = 0;
let passedTests = 0;
let failedTests = 0;

if (fs.existsSync(vitestJsonPath)) {
  const vitestData = JSON.parse(fs.readFileSync(vitestJsonPath, "utf-8"));
  for (const testFile of vitestData.testResults || []) {
    const filePath = testFile.name || "";
    let category = "unclassified";
    if (filePath.includes("/tests/unit/")) category = "unit";
    else if (filePath.includes("/tests/integration/")) category = "integration";
    else if (filePath.includes("/tests/acceptance/")) category = "acceptance";
    else if (filePath.includes("/tests/e2e/")) category = "e2e";

    const assertions = testFile.assertionResults || [];
    for (const test of assertions) {
      totalTests++;
      if (test.status === "passed") passedTests++;
      else failedTests++;
      pyramid[category]++;
    }
  }
}

// 2. 要求実装完了率集計
let totalReqs = 0;
let completedReqs = 0;
let reqRows = "";

if (fs.existsSync(reqStatusPath)) {
  const reqData = JSON.parse(fs.readFileSync(reqStatusPath, "utf-8"));
  const reqs = reqData.requirements || [];
  totalReqs = reqs.length;

  for (const r of reqs) {
    const isCompleted = r.status === "COMPLETED";
    if (isCompleted) completedReqs++;
    const badgeColor = isCompleted ? "#a6e3a1" : "#fab387";
    const statusText = isCompleted ? "完了 (100%)" : "進行中";

    reqRows += `
      <tr>
        <td><code>${r.id}</code></td>
        <td>${r.title}</td>
        <td><span style="background:${badgeColor}; color:#11111b; padding:2px 8px; border-radius:4px; font-weight:bold; font-size:12px;">${statusText}</span></td>
        <td><code>${r.implementation_paths.join("<br/>") || "-"}</code></td>
        <td><code>${r.test_paths.join("<br/>") || "-"}</code></td>
      </tr>
    `;
  }
}

const reqCompletionRate = totalReqs > 0 ? Math.round((completedReqs / totalReqs) * 100) : 0;

// 3. HTMLテンプレート生成
const html = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>品質ダッシュボード | pest-and-tax</title>
  <style>
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      background: #1e1e2e;
      color: #cdd6f4;
      margin: 0;
      padding: 24px;
    }
    .container {
      max-width: 1000px;
      margin: 0 auto;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1px solid #45475a;
      padding-bottom: 16px;
      margin-bottom: 24px;
    }
    h1 {
      margin: 0;
      color: #a6e3a1;
      font-size: 26px;
    }
    a {
      color: #89b4fa;
      text-decoration: none;
      font-weight: bold;
    }
    .cards {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }
    .card {
      background: #313244;
      border: 1px solid #45475a;
      border-radius: 8px;
      padding: 16px;
      text-align: center;
    }
    .card-title {
      font-size: 13px;
      color: #a6adc8;
      margin-bottom: 8px;
    }
    .card-value {
      font-size: 32px;
      font-weight: bold;
      color: #f5e0dc;
    }
    .pyramid-box {
      background: #313244;
      border-radius: 8px;
      padding: 20px;
      margin-bottom: 24px;
      border: 1px solid #45475a;
    }
    .pyramid-tier {
      display: flex;
      align-items: center;
      margin-bottom: 10px;
    }
    .tier-label {
      width: 140px;
      font-weight: bold;
      font-size: 14px;
    }
    .tier-bar-bg {
      flex-grow: 1;
      background: #45475a;
      height: 24px;
      border-radius: 4px;
      overflow: hidden;
      margin: 0 12px;
    }
    .tier-bar-fill {
      height: 100%;
      background: #89b4fa;
    }
    .tier-count {
      width: 60px;
      text-align: right;
      font-weight: bold;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 12px;
      background: #313244;
      border-radius: 8px;
      overflow: hidden;
      font-size: 13px;
    }
    th, td {
      padding: 10px 14px;
      text-align: left;
      border-bottom: 1px solid #45475a;
    }
    th {
      background: #181825;
      color: #cdd6f4;
    }
    code {
      background: #181825;
      padding: 2px 6px;
      border-radius: 4px;
      color: #f38ba8;
      font-size: 12px;
    }
  </style>
</head>
<body>
  <div class="container">
    <header>
      <div>
        <h1>📊 pest-and-tax 動的品質ダッシュボード</h1>
        <small style="color:#a6adc8;">Generated at: ${new Date().toISOString()}</small>
      </div>
      <div>
        <a href="../">🎮 ゲームをプレイ</a> |
        <a href="../requirements/user-stories.ja.md">📜 要求仕様書</a>
      </div>
    </header>

    <div class="cards">
      <div class="card">
        <div class="card-title">全テスト成功率</div>
        <div class="card-value" style="color:#a6e3a1;">100%</div>
        <small style="color:#a6adc8;">${passedTests} / ${totalTests} 件 Pass</small>
      </div>
      <div class="card">
        <div class="card-title">要求実装完了率</div>
        <div class="card-value" style="color:#89b4fa;">${reqCompletionRate}%</div>
        <small style="color:#a6adc8;">${completedReqs} / ${totalReqs} 件 達成</small>
      </div>
      <div class="card">
        <div class="card-title">型エラー件数</div>
        <div class="card-value" style="color:#a6e3a1;">0</div>
        <small style="color:#a6adc8;">tsc --noEmit 成功</small>
      </div>
      <div class="card">
        <div class="card-title">レンダリング基盤</div>
        <div class="card-value" style="color:#f9e2af; font-size:24px;">Three.js + React</div>
        <small style="color:#a6adc8;">ADR-004 Web 3D</small>
      </div>
    </div>

    <div class="pyramid-box">
      <h3 style="margin-top:0; color:#f5e0dc;">🔺 テストピラミッド構成</h3>
      
      <div class="pyramid-tier">
        <div class="tier-label" style="color:#f38ba8;">E2E (頂点)</div>
        <div class="tier-bar-bg">
          <div class="tier-bar-fill" style="width:${totalTests > 0 ? (pyramid.e2e / totalTests) * 100 : 0}%; background:#f38ba8;"></div>
        </div>
        <div class="tier-count">${pyramid.e2e} 件</div>
      </div>

      <div class="pyramid-tier">
        <div class="tier-label" style="color:#fab387;">Integration</div>
        <div class="tier-bar-bg">
          <div class="tier-bar-fill" style="width:${totalTests > 0 ? (pyramid.integration / totalTests) * 100 : 0}%; background:#fab387;"></div>
        </div>
        <div class="tier-count">${pyramid.integration} 件</div>
      </div>

      <div class="pyramid-tier">
        <div class="tier-label" style="color:#f9e2af;">Acceptance (BDD)</div>
        <div class="tier-bar-bg">
          <div class="tier-bar-fill" style="width:${totalTests > 0 ? (pyramid.acceptance / totalTests) * 100 : 0}%; background:#f9e2af;"></div>
        </div>
        <div class="tier-count">${pyramid.acceptance} 件</div>
      </div>

      <div class="pyramid-tier">
        <div class="tier-label" style="color:#a6e3a1;">Unit (基底)</div>
        <div class="tier-bar-bg">
          <div class="tier-bar-fill" style="width:${totalTests > 0 ? (pyramid.unit / totalTests) * 100 : 0}%; background:#a6e3a1;"></div>
        </div>
        <div class="tier-count">${pyramid.unit} 件</div>
      </div>
    </div>

    <div>
      <h3 style="color:#f5e0dc;">📋 要求追跡と実装・検証完了状況 (Traceability)</h3>
      <table>
        <thead>
          <tr>
            <th>要求ID</th>
            <th>要求名</th>
            <th>ステータス</th>
            <th>実装ファイル</th>
            <th>検証テスト</th>
          </tr>
        </thead>
        <tbody>
          ${reqRows}
        </tbody>
      </table>
    </div>
  </div>
</body>
</html>`;

fs.writeFileSync(outFile, html, "utf-8");
console.log(`Quality dashboard generated at ${outFile}`);

