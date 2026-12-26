import fs from "fs";
import path from "path";

const rootDir = process.cwd();
let ymlPath = path.join(rootDir, "docs", "requirements", "requirements.yml");
if (!fs.existsSync(ymlPath)) {
  ymlPath = path.join(rootDir, "requirements.yml");
}
const outDir = path.join(rootDir, "docs", "pages", "requirements");
const outFile = path.join(outDir, "user-stories.ja.md");

if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

const content = fs.readFileSync(ymlPath, "utf-8");

// YAMLから簡易パース（外部ライブラリ非依存）
let markdown = `# 要求仕様書 (User Stories & Acceptance Criteria)\n\n`;
markdown += `> 本ドキュメントは \`requirements.yml\` より自動生成されています。編集は \`requirements.yml\` を行ってください。\n\n`;
markdown += `[← トップへ戻る](../) | [📊 品質ダッシュボード](../quality-dashboard/)\n\n---\n\n`;

// 簡単な行ベースのパーサーで人間可読なMarkdownを構成
const lines = content.split("\n");
let inUserStories = false;
let currentStory = null;
let currentAC = null;
let currentGiven = [];
let inGiven = false;

for (const rawLine of lines) {
  const line = rawLine.trimEnd();
  const trimmed = line.trim();

  if (trimmed.startsWith("user_stories:")) {
    inUserStories = true;
    continue;
  }
  if (trimmed.startsWith("quality_scenarios:")) {
    inUserStories = false;
    break;
  }

  if (!inUserStories) continue;

  if (trimmed.startsWith("- id: US-")) {
    const id = trimmed.replace("- id:", "").trim();
    currentStory = { id, title: "", actor: "", goal: "", reason: "", acs: [] };
    markdown += `\n## 👤 ユーザーストーリー: ${id}\n\n`;
    continue;
  }

  if (currentStory && trimmed.startsWith("title:") && !currentAC) {
    currentStory.title = trimmed.replace("title:", "").trim().replace(/^["']|["']$/g, "");
    markdown += `### ${currentStory.title}\n\n`;
    continue;
  }
  if (currentStory && trimmed.startsWith("actor:")) {
    currentStory.actor = trimmed.replace("actor:", "").trim().replace(/^["']|["']$/g, "");
    continue;
  }
  if (currentStory && trimmed.startsWith("goal:")) {
    currentStory.goal = trimmed.replace("goal:", "").trim().replace(/^["']|["']$/g, "");
    continue;
  }
  if (currentStory && trimmed.startsWith("reason:")) {
    currentStory.reason = trimmed.replace("reason:", "").trim().replace(/^["']|["']$/g, "");
    markdown += `> **ストーリー定義**:\n> **${currentStory.actor}** として、**${currentStory.goal}** したい。\n> なぜなら **${currentStory.reason}** だからだ。\n\n`;
    markdown += `#### 受け入れ基準 (Acceptance Criteria)\n\n`;
    continue;
  }

  if (trimmed.startsWith("- ac_id:")) {
    const acId = trimmed.replace("- ac_id:", "").trim();
    currentAC = { id: acId, priority: "Must", title: "", given: [], when: "", then: "" };
    continue;
  }

  if (currentAC) {
    if (trimmed.startsWith("priority:")) {
      currentAC.priority = trimmed.replace("priority:", "").trim().replace(/^["']|["']$/g, "");
    } else if (trimmed.startsWith("title:")) {
      currentAC.title = trimmed.replace("title:", "").trim().replace(/^["']|["']$/g, "");
      markdown += `##### 🎯 \`${currentAC.id}\` [${currentAC.priority}] ${currentAC.title}\n\n`;
    } else if (trimmed.startsWith("given:")) {
      inGiven = true;
    } else if (inGiven && trimmed.startsWith("- ")) {
      const g = trimmed.replace("- ", "").trim().replace(/^["']|["']$/g, "");
      currentAC.given.push(g);
    } else if (trimmed.startsWith("when:")) {
      inGiven = false;
      currentAC.when = trimmed.replace("when:", "").trim().replace(/^["']|["']$/g, "");
    } else if (trimmed.startsWith("then:")) {
      currentAC.then = trimmed.replace("then:", "").trim().replace(/^["']|["']$/g, "");

      // AC出力
      markdown += `* **【前提 (Given)】**\n`;
      currentAC.given.forEach((g) => {
        markdown += `  * ${g}\n`;
      });
      markdown += `* **【もし (When)】**: ${currentAC.when}\n`;
      markdown += `* **【ならば (Then)】**: ${currentAC.then}\n\n`;
      currentAC = null;
    }
  }
}

fs.writeFileSync(outFile, markdown, "utf-8");
console.log(`Humanized requirements written to ${outFile}`);
