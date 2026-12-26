function findComposerCard(doc: Document) {
  const selectors = [
    '[data-testid="agent-input-box"] .surface-composer-card',
    '.surface-composer .surface-composer-card',
    '.surface-composer-card',
    '[data-testid="agent-input-box"]',
    '#antigravity\\.agentSidePanelInputBox',
  ];
  for (const sel of selectors) {
    try {
      const list = doc.querySelectorAll<HTMLElement>(sel);
      for (const el of list) {
        const r = el.getBoundingClientRect();
        if (r && r.width >= 220 && r.height >= 40) return el;
      }
    } catch {}
  }
  return null;
}

const FOOTER = '.agy-composer-footer, [data-testid="composer-footer"]';
const EDITOR = '[contenteditable="true"], textarea, [role="textbox"]';
const STOP = '[data-testid="input-cancel-button"], [data-testid="stop-generation-button"], ' +
  'button[aria-label*="stop generation" i], button[aria-label*="stop generating" i], ' +
  'button[aria-label*="停止生成"]';
const SEND = '[data-testid="send-button"], [data-testid="input-send-button"]';

function conversationOf(card: HTMLElement | null) {
  // The sidebar also contains data-cascade-id entries. Only take the owner.
  return card?.closest<HTMLElement>('[data-cascade-id]')?.dataset.cascadeId ||
    document.location.pathname.match(/\b[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}\b/i)?.[0] || '';
}

function dashboardLevel(panel: Element | null) {
  const chip = (panel?.shadowRoot || panel)?.querySelector(
    '[aria-label="Context window"], [aria-label="上下文窗口"], .context-label'
  );
  const title = chip?.closest<HTMLElement>('[title]')?.title || '';
  const number = title.match(/(?:Ctx|Context|上下文)\s*([0-9.]+)\s*%/i) ||
    chip?.querySelector('.context-label')?.textContent.match(/([0-9.]+)\s*%/) ||
    chip?.textContent.match(/^\s*([0-9.]+)\s*%/);
  if (!number || Number(number[1]) > 100) return null;
  const capacity = title.match(/\/\s*([\d.,]+\s*[km]?)/i)?.[1] || '';
  return { pct: Number(number[1]), capacity };
}

export { dashboardLevel, STOP, findComposerCard, conversationOf, EDITOR, FOOTER, SEND };
