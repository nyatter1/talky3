/**
 * Pure TypeScript PDF 1.4 generator for the Talky v3 Bot Scripting API Reference.
 * Produces a clean, multi-page, printable reference manual with zero external deps.
 */

type PdfFontKey = 'F1' | 'F2' | 'F3'; // F1=Helvetica, F2=Helvetica-Bold, F3=Courier

interface PdfDrawOp {
  cmd: string;
}

interface PdfPageBuilder {
  ops: PdfDrawOp[];
  y: number;
}

const PAGE_W = 612;
const PAGE_H = 792;
const MARGIN_L = 44;
const MARGIN_R = 44;
const CONTENT_W = PAGE_W - MARGIN_L - MARGIN_R;
const TOP_Y = PAGE_H - 52;
const BOTTOM_Y = 50;

function sanitizePdfAscii(raw: string): string {
  return String(raw ?? '')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2022/g, '*')
    .replace(/\u2192/g, '->')
    .replace(/\u2026/g, '...')
    .replace(/[^\x20-\x7E]/g, ' ');
}

function escapePdfString(raw: string): string {
  return sanitizePdfAscii(raw)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function estimateCharWidth(ch: string, font: PdfFontKey, size: number): number {
  if (font === 'F3') return size * 0.6;
  const factor = font === 'F2' ? 1.05 : 1.0;
  if ('iIl1|!.,:;\'"`'.includes(ch)) return size * 0.28 * factor;
  if ('mwMW@#%&QOGCD'.includes(ch)) return size * 0.72 * factor;
  if (ch >= 'A' && ch <= 'Z') return size * 0.62 * factor;
  if (ch === ' ') return size * 0.28 * factor;
  return size * 0.49 * factor;
}

function estimateTextWidth(text: string, font: PdfFontKey, size: number): number {
  let w = 0;
  for (let i = 0; i < text.length; i += 1) {
    w += estimateCharWidth(text[i], font, size);
  }
  return w;
}

function wrapText(text: string, font: PdfFontKey, size: number, maxWidth: number): string[] {
  const clean = sanitizePdfAscii(text);
  const paragraphs = clean.split('\n');
  const lines: string[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('');
      continue;
    }

    if (font === 'F3') {
      // Preserve leading indentation for code lines and wrap softly if needed
      const maxChars = Math.max(24, Math.floor(maxWidth / (size * 0.6)));
      let remaining = para;
      const indentMatch = remaining.match(/^(\s+)/);
      const indent = indentMatch ? indentMatch[1] : '';
      while (remaining.length > maxChars) {
        let splitAt = remaining.lastIndexOf(' ', maxChars);
        if (splitAt <= indent.length + 4) splitAt = maxChars;
        lines.push(remaining.slice(0, splitAt));
        remaining = `${indent}  ${remaining.slice(splitAt).trimStart()}`;
      }
      if (remaining) lines.push(remaining);
      continue;
    }

    const words = para.split(/\s+/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (estimateTextWidth(candidate, font, size) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (estimateTextWidth(word, font, size) > maxWidth) {
          let chunk = '';
          for (const ch of word) {
            if (estimateTextWidth(chunk + ch, font, size) > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = word;
        }
      }
    }
    if (current) lines.push(current);
  }

  return lines;
}

class PdfDocWriter {
  private pages: PdfPageBuilder[] = [];
  private current: PdfPageBuilder;
  private botName?: string;

  constructor(botName?: string) {
    this.botName = botName;
    this.current = { ops: [], y: TOP_Y };
    this.pages.push(this.current);
  }

  private newPage(): void {
    this.current = { ops: [], y: TOP_Y };
    this.pages.push(this.current);
  }

  private ensureSpace(neededHeight: number): void {
    if (this.current.y - neededHeight < BOTTOM_Y) {
      this.newPage();
    }
  }

  private drawText(
    x: number,
    y: number,
    text: string,
    font: PdfFontKey,
    size: number,
    rgb: [number, number, number] = [0.12, 0.14, 0.18],
  ): void {
    const safe = escapePdfString(text);
    this.current.ops.push({
      cmd: `BT /${font} ${size.toFixed(1)} Tf ${rgb[0].toFixed(3)} ${rgb[1].toFixed(3)} ${rgb[2].toFixed(3)} rg 1 0 0 1 ${x.toFixed(2)} ${y.toFixed(2)} Tm (${safe}) Tj ET`,
    });
  }

  private drawRect(
    x: number,
    y: number,
    w: number,
    h: number,
    fillRgb: [number, number, number],
    strokeRgb?: [number, number, number],
  ): void {
    let cmd = `${fillRgb[0].toFixed(3)} ${fillRgb[1].toFixed(3)} ${fillRgb[2].toFixed(3)} rg `;
    if (strokeRgb) {
      cmd += `${strokeRgb[0].toFixed(3)} ${strokeRgb[1].toFixed(3)} ${strokeRgb[2].toFixed(3)} RG 0.7 w `;
    }
    cmd += `${x.toFixed(2)} ${y.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re ${strokeRgb ? 'B' : 'f'}`;
    this.current.ops.push({ cmd });
  }

  addCoverBanner(): void {
    const boxH = 74;
    const boxY = this.current.y - boxH + 12;
    this.drawRect(MARGIN_L, boxY, CONTENT_W, boxH, [0.09, 0.11, 0.17], [0.35, 0.4, 0.95]);
    this.drawRect(MARGIN_L, boxY, 5, boxH, [0.35, 0.4, 0.95]);

    this.drawText(MARGIN_L + 16, boxY + 48, 'TALKY v3 BOT API REFERENCE', 'F2', 17, [1, 1, 1]);
    this.drawText(
      MARGIN_L + 16,
      boxY + 30,
      this.botName
        ? `Documentation generated for bot: ${this.botName}`
        : 'Complete Scripting Guide for Interactive UI, Temp Channels, Media & Permissions',
      'F1',
      9.5,
      [0.78, 0.82, 0.94],
    );
    this.drawText(
      MARGIN_L + 16,
      boxY + 14,
      'Channels & Voice  |  Roles & Perms  |  Slash Field Boxes  |  Embeds & Buttons  |  Temp Rooms  |  GIFs & Images',
      'F1',
      8.0,
      [0.62, 0.72, 0.98],
    );
    this.current.y = boxY - 16;
  }

  addSection(num: string, title: string, subtitle?: string): void {
    this.ensureSpace(subtitle ? 44 : 30);
    const barY = this.current.y - 16;
    this.drawRect(MARGIN_L, barY, CONTENT_W, 20, [0.93, 0.94, 0.98]);
    this.drawRect(MARGIN_L, barY, 4, 20, [0.34, 0.39, 0.94]);
    this.drawText(MARGIN_L + 11, barY + 6, `${num}. ${title}`, 'F2', 11.5, [0.1, 0.13, 0.24]);
    this.current.y = barY - 10;
    if (subtitle) {
      this.addParagraph(subtitle, 9, [0.35, 0.38, 0.45]);
    }
  }

  addSubheading(title: string): void {
    this.ensureSpace(22);
    this.drawText(MARGIN_L, this.current.y - 4, title, 'F2', 9.8, [0.22, 0.27, 0.62]);
    this.current.y -= 16;
  }

  addParagraph(
    text: string,
    size = 9.2,
    rgb: [number, number, number] = [0.18, 0.2, 0.25],
  ): void {
    const lines = wrapText(text, 'F1', size, CONTENT_W);
    const lineH = size + 3.8;
    for (const line of lines) {
      this.ensureSpace(lineH);
      if (line) {
        this.drawText(MARGIN_L, this.current.y - size, line, 'F1', size, rgb);
      }
      this.current.y -= lineH;
    }
    this.current.y -= 3;
  }

  addApiItem(signature: string, description: string): void {
    const sigLines = wrapText(signature, 'F3', 8.7, CONTENT_W - 10);
    const descLines = wrapText(description, 'F1', 8.9, CONTENT_W - 14);
    const totalH = sigLines.length * 12 + descLines.length * 12.2 + 6;
    this.ensureSpace(Math.min(totalH, 60));

    for (const line of sigLines) {
      this.ensureSpace(13);
      this.drawRect(MARGIN_L, this.current.y - 10.5, 2.5, 9.5, [0.35, 0.4, 0.95]);
      this.drawText(MARGIN_L + 8, this.current.y - 9, line, 'F3', 8.7, [0.08, 0.18, 0.42]);
      this.current.y -= 12;
    }
    for (const line of descLines) {
      this.ensureSpace(12.5);
      if (line) {
        this.drawText(MARGIN_L + 10, this.current.y - 8.5, line, 'F1', 8.9, [0.24, 0.27, 0.32]);
      }
      this.current.y -= 12.2;
    }
    this.current.y -= 3.5;
  }

  addCodeBlock(code: string): void {
    const rawLines = sanitizePdfAscii(code).trimEnd().split('\n');
    const wrapped: string[] = [];
    for (const r of rawLines) {
      if (!r.trim()) {
        wrapped.push('');
      } else {
        wrapped.push(...wrapText(r, 'F3', 8.2, CONTENT_W - 18));
      }
    }

    const lineH = 11.2;
    let idx = 0;
    while (idx < wrapped.length) {
      const avail = this.current.y - BOTTOM_Y - 14;
      const maxFit = Math.max(3, Math.floor(avail / lineH));
      if (avail < 40) {
        this.newPage();
        continue;
      }
      const chunk = wrapped.slice(idx, idx + maxFit);
      const boxH = chunk.length * lineH + 12;
      const boxY = this.current.y - boxH;
      this.drawRect(MARGIN_L, boxY, CONTENT_W, boxH, [0.96, 0.97, 0.99], [0.84, 0.87, 0.93]);
      let lineY = this.current.y - 14;
      for (const line of chunk) {
        if (line) {
          this.drawText(MARGIN_L + 9, lineY, line, 'F3', 8.2, [0.12, 0.15, 0.22]);
        }
        lineY -= lineH;
      }
      this.current.y = boxY - 8;
      idx += chunk.length;
      if (idx < wrapped.length) {
        this.newPage();
      }
    }
  }

  toPdfBytes(): Uint8Array {
    const totalPages = this.pages.length;

    // Stamp running header & footer onto every page
    for (let i = 0; i < totalPages; i += 1) {
      const p = this.pages[i];
      const pageNum = i + 1;
      if (pageNum > 1) {
        p.ops.push({
          cmd: `BT /F1 8.0 Tf 0.480 0.500 0.560 rg 1 0 0 1 ${MARGIN_L.toFixed(2)} ${(PAGE_H - 30).toFixed(2)} Tm (${escapePdfString('Talky v3 Bot API Reference')}) Tj ET`,
        });
        p.ops.push({
          cmd: `0.860 0.880 0.920 RG 0.6 w ${MARGIN_L.toFixed(2)} ${(PAGE_H - 35).toFixed(2)} m ${(PAGE_W - MARGIN_R).toFixed(2)} ${(PAGE_H - 35).toFixed(2)} l S`,
        });
      }
      p.ops.push({
        cmd: `0.860 0.880 0.920 RG 0.6 w ${MARGIN_L.toFixed(2)} 36.00 m ${(PAGE_W - MARGIN_R).toFixed(2)} 36.00 l S`,
      });
      const footerLeft = this.botName
        ? `Bot: ${this.botName}  |  Talky v3 Developer Documentation`
        : 'Talky v3 Developer Documentation';
      const footerRight = `Page ${pageNum} of ${totalPages}`;
      p.ops.push({
        cmd: `BT /F1 8.0 Tf 0.480 0.500 0.560 rg 1 0 0 1 ${MARGIN_L.toFixed(2)} 24.00 Tm (${escapePdfString(footerLeft)}) Tj ET`,
      });
      const rightW = estimateTextWidth(footerRight, 'F1', 8.0);
      p.ops.push({
        cmd: `BT /F1 8.0 Tf 0.480 0.500 0.560 rg 1 0 0 1 ${(PAGE_W - MARGIN_R - rightW).toFixed(2)} 24.00 Tm (${escapePdfString(footerRight)}) Tj ET`,
      });
    }

    // Object numbering:
    // 1: Catalog
    // 2: Pages
    // 3: Font F1 (Helvetica)
    // 4: Font F2 (Helvetica-Bold)
    // 5: Font F3 (Courier)
    // 6..(5 + 2*N): for each page i: Page object (6 + 2*i), Content stream (7 + 2*i)
    const encoder = new TextEncoder();
    const parts: string[] = [];
    const offsets: number[] = [0]; // 1-indexed object offsets; entry 0 unused
    let byteCursor = 0;

    const pushChunk = (str: string) => {
      parts.push(str);
      byteCursor += encoder.encode(str).length;
    };

    const addObj = (id: number, body: string) => {
      offsets[id] = byteCursor;
      pushChunk(`${id} 0 obj\n${body}\nendobj\n`);
    };

    pushChunk('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    const pageObjIds: number[] = [];
    for (let i = 0; i < totalPages; i += 1) {
      pageObjIds.push(6 + i * 2);
    }

    addObj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    addObj(
      2,
      `<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${totalPages} >>`,
    );
    addObj(3, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    addObj(4, '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    addObj(5, '<< /Type /Font /Subtype /Type1 /BaseFont /Courier /Encoding /WinAnsiEncoding >>');

    for (let i = 0; i < totalPages; i += 1) {
      const pageId = 6 + i * 2;
      const contentId = 7 + i * 2;
      const streamData = `${this.pages[i].ops.map((o) => o.cmd).join('\n')}\n`;
      const streamLen = encoder.encode(streamData).length;

      addObj(
        pageId,
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PAGE_W} ${PAGE_H}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${contentId} 0 R >>`,
      );
      addObj(contentId, `<< /Length ${streamLen} >>\nstream\n${streamData}endstream`);
    }

    const xrefOffset = byteCursor;
    const totalObjects = 5 + totalPages * 2;
    let xref = `xref\n0 ${totalObjects + 1}\n0000000000 65535 f \n`;
    for (let id = 1; id <= totalObjects; id += 1) {
      const off = String(offsets[id] ?? 0).padStart(10, '0');
      xref += `${off} 00000 n \n`;
    }
    pushChunk(xref);
    pushChunk(
      `trailer\n<< /Size ${totalObjects + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
    );

    return encoder.encode(parts.join(''));
  }
}

export function buildBotApiReferencePdfBytes(botName?: string): Uint8Array {
  const doc = new PdfDocWriter(botName);

  doc.addCoverBanner();

  doc.addSection(
    '1',
    'Overview, Lifecycle & Event Handlers',
    'Talky v3 bot scripts run inside a sandboxed async JavaScript runtime with direct access to server channels, roles, slash command field boxes, interactive chat components, GIFs, images, temporary private channels, and persistent per-bot storage.',
  );
  doc.addApiItem(
    'bot.prefix(prefixChar)',
    'Sets the command trigger prefix (default "/"). Example: bot.prefix("/") or bot.prefix("!").',
  );
  doc.addApiItem(
    'bot.on(eventName, async (ctx) => { ... })',
    'Subscribes to server events: "ready", "message", "messageDelete", "reactionAdd", "reactionRemove", "memberJoin", "memberLeave", "command", "buttonClick", "selectMenu", and "interaction".',
  );
  doc.addApiItem(
    'bot.every(interval, async (ctx) => { ... })',
    'Runs a repeating task on an interval (e.g. "30s", "5m", "1h", or milliseconds). Minimum interval is 10s.',
  );
  doc.addApiItem(
    'bot.log(...args)  /  ctx.log(...args)',
    'Writes timestamped entries to the Bot Code Studio Output console for debugging and live testing.',
  );

  doc.addSection(
    '2',
    'Discord-Style Slash Commands & Field Boxes',
    'Define typed command options so users see interactive pill input boxes right inside the chat bar before sending a command.',
  );
  doc.addApiItem(
    'bot.command(name, configOrFn, fn?)',
    'Registers a slash command. Config accepts { description, aliases, permissions, cooldownMs, options }.',
  );
  doc.addApiItem(
    'Option Types: string | integer | number | boolean | choice | user | channel | role',
    'Each option object supports { name, description, type, required, default, min, max, choices: [{ name, value }] }. User/channel/role options open searchable pickers in chat!',
  );
  doc.addApiItem(
    'ctx.options / ctx.fields',
    'Key-value object of all parsed field box values (also works when users type inline key:value or positional args).',
  );
  doc.addApiItem(
    'ctx.getString(name, fallback?) | ctx.getNumber(name, fallback?) | ctx.getBoolean(name, fallback?)',
    'Typed field getters that automatically validate and coerce values to strings, numbers, or booleans.',
  );
  doc.addApiItem(
    'ctx.getUser(name) | ctx.getChannel(name) | ctx.getRole(name) | ctx.getOption(name)',
    'Resolves entity fields directly to matching Member, Channel, or Role objects in the current server.',
  );
  doc.addCodeBlock(
`bot.command('ticket', {
  description: 'Open a private temporary ticket channel',
  options: [
    { name: 'action', type: 'choice', required: true, choices: [
      { name: 'Create Ticket', value: 'create' },
      { name: 'Close Ticket', value: 'close' },
    ]},
    { name: 'reason', type: 'string', required: false, description: 'What do you need help with?' },
    { name: 'minutes', type: 'integer', default: 30, min: 5, max: 1440 },
  ],
}, async (ctx) => {
  const action = ctx.getString('action', 'create');
  const reason = ctx.getString('reason', 'General support');
  const minutes = ctx.getNumber('minutes', 30);
  // ...
});`
  );

  doc.addSection(
    '3',
    'Interactive Chat UI: Embeds, Buttons & Dropdowns',
    'Build rich message cards, button rows, and select menus that users can click right in chat without typing commands.',
  );
  doc.addSubheading('UI Builder Helpers (bot.ui.*)');
  doc.addApiItem(
    'bot.ui.embed({ title, description, color, footer, thumbnail, image, author, url, timestamp, fields })',
    'Builds a structured embed card. Each field supports { name, value, inline }.',
  );
  doc.addApiItem(
    'bot.ui.button({ id, label, style, emoji, disabled, url })',
    'Styles: "primary" | "secondary" | "success" | "danger" | "link". Passing url creates an external link button; otherwise clicking triggers bot.button(id, fn).',
  );
  doc.addApiItem(
    'bot.ui.select({ id, placeholder, options, minValues, maxValues, disabled })',
    'Creates a dropdown selector. Use bot.ui.option(label, value, { description, emoji, default }) for items. Multi-select supported via maxValues > 1.',
  );
  doc.addApiItem(
    'bot.ui.row(...elements)  |  bot.ui.actionRow(...elements)',
    'Wraps up to 5 buttons or 1 select menu into an interactive row under a bot message.',
  );
  doc.addSubheading('Sending, Updating & Handling Interactions');
  doc.addApiItem(
    'bot.button(customId, async (ctx) => ...)  |  bot.select(customId, async (ctx) => ...)',
    'Registers click or selection handlers. Use "*" as customId to match any button/select, or prefixes with your own checks.',
  );
  doc.addApiItem(
    'await ctx.sendUI({ content, embeds, components })  |  await ctx.replyUI(...)  |  await ctx.sendEmbed(embed)',
    'Sends rich embeds and interactive button/select rows into the channel (replyUI attaches a quote reference).',
  );
  doc.addApiItem(
    'await ctx.updateMessage({ content, embeds, components })  |  await ctx.deferUpdate()',
    'Updates the clicked message in place (disable buttons, update embed status, change labels) immediately on interaction.',
  );
  doc.addApiItem(
    'ctx.customId  |  ctx.values  |  ctx.value  |  ctx.interactionType',
    'Inside button/select handlers, read the clicked component ID and any selected dropdown values.',
  );

  doc.addSection(
    '4',
    'Channels, Voice Channels, Channel Perms & Temp Rooms',
    'Bots can create standard text, announcement, media, voice, or auto-expiring temporary private channels and configure fine-grained per-role and per-user channel permission overwrites.',
  );
  doc.addSubheading('Creating Channels & Voice Channels');
  doc.addApiItem(
    'await ctx.createChannel({ name, kind, topic, private, allowedUsers, allowedRoles, deniedRoles, roleOverwrites, userOverwrites, afterSection, slowmodeSeconds, locked })',
    'Creates any channel type ("text" | "voice" | "announcement" | "media"; alias type accepted for kind). Supports passing role names or IDs in roleOverwrites and usernames or IDs in userOverwrites.',
  );
  doc.addApiItem(
    'await ctx.createVoiceChannel(nameOrOpts)  |  await ctx.createTextChannel(nameOrOpts)',
    'Dedicated helpers to create Voice Channels (kind: "voice") or Text Channels directly from a string or full options object (private, allowedRoles, roleOverwrites, afterSection, duration).',
  );
  doc.addApiItem(
    'await ctx.createAnnouncementChannel(nameOrOpts)  |  await ctx.createMediaChannel(nameOrOpts)  |  await ctx.createDivider(label, opts?)',
    'Creates announcement/media channels or sidebar category dividers.',
  );
  doc.addApiItem(
    'await ctx.createTempChannel({ name, kind, durationSeconds, allowedUsers, allowedRoles, reason, topic, categoryName, slowmodeSeconds })',
    'Creates an auto-expiring channel (default private: true). Accepts durationSeconds (or duration: "30m") and kind: "text" | "voice".',
  );
  doc.addApiItem(
    'await ctx.createPrivateChannel({ name, kind, allowedUsers, allowedRoles, topic, durationSeconds })  |  await ctx.extendTempChannel(durationOrSec, channelRef?)',
    'Creates a private text or voice room restricted to listed users and roles, or extends a temp channel timer.',
  );
  doc.addSubheading('Channel Permissions & Access Overwrites');
  doc.addApiItem(
    'await ctx.setChannelPerms(targetRoleOrUser, permissions, channelRef?)  |  await ctx.setChannelPermissions(...)',
    'Sets boolean channel overwrites for any role name/ID, @username/ID, or "@everyone" (also accepts object form: { channel, role, user, everyone, permissions, merge }). Merges cleanly by default.',
  );
  doc.addApiItem(
    'await ctx.clearChannelPerms(targetRoleOrUser, channelRef?)  |  ctx.getChannelPerms(channelRef?)',
    'Removes a role or user overwrite from a channel, or inspects current isPrivate, locked, roleOverwrites, and userOverwrites.',
  );
  doc.addApiItem(
    'await ctx.setChannelAccess(channelRef, { isPrivate, allowedUsers, allowedRoles, deniedRoles, roleOverwrites, userOverwrites })',
    'Replaces visibility, role/user allowlists, and channel permission overwrites in one call.',
  );
  doc.addApiItem(
    'await ctx.grantChannelAccess({ users, roles, permissions }, channelRef?)  |  await ctx.revokeChannelAccess({ users, roles }, channelRef?)',
    'Quickly grants or revokes channel access (plus optional permission overwrites) without overwriting other members.',
  );
  doc.addApiItem(
    'await ctx.renameChannel(newName, channelRef?)  |  await ctx.setChannelTopic(topic, channelRef?)  |  await ctx.deleteChannel(channelRef?)',
    'Updates channel name/topic or deletes a channel cleanly.',
  );
  doc.addApiItem(
    'await ctx.lockChannel(locked, channelRef?)  |  await ctx.setSlowmode(seconds, channelRef?)',
    'Locks/unlocks channel messaging for @everyone or applies slowmode cooldowns (0-300s).',
  );

  doc.addSection(
    '5',
    'GIFs, Web Images, Polls & Advanced Messaging',
    'Search and send animated GIFs, web images, galleries, and polls directly from your bot scripts.',
  );
  doc.addApiItem(
    'await ctx.searchGifs(query, limit?)  |  await ctx.sendGif(queryOrUrl, caption?)',
    'Searches GIFs (with automatic fallback to web images) and posts an animated GIF attachment in chat.',
  );
  doc.addApiItem(
    'await ctx.searchImages(query, limit?)  |  await ctx.sendWebImage(queryOrUrl, caption?)',
    'Searches web images and posts a selected image attachment.',
  );
  doc.addApiItem(
    'await ctx.sendImage(url, captionOrOpts?)  |  await ctx.sendImages(urls, caption?)',
    'Attaches one or multiple image URLs (with optional name/caption) to a bot message.',
  );
  doc.addApiItem(
    'await ctx.send(text, opts?)  |  await ctx.reply(text, opts?)  |  await ctx.sendTo(channelRef, text, opts?)  |  await ctx.dm(userRef, text)',
    'Sends plain, rich UI, media, or direct messages to channels or members.',
  );
  doc.addApiItem(
    'await ctx.sendPoll(question, options[], allowMultiple?)',
    'Posts a live interactive poll card in the current channel.',
  );
  doc.addApiItem(
    'await ctx.edit(messageId, contentOrPatch)  |  await ctx.delete(messageId?)  |  await ctx.bulkDelete(count, channelRef?)',
    'Edits, deletes, or bulk-purges recent messages (up to 50 at once).',
  );
  doc.addApiItem(
    'await ctx.fetchMessages(limit?, channelRef?)  |  await ctx.pin(messageId?)  |  await ctx.unpin(messageId?)  |  await ctx.react(emoji)',
    'Reads recent chat history, pins important announcements, and adds emoji reactions.',
  );
  doc.addApiItem(
    'await ctx.awaitMessage(filterFnOrOpts?, timeoutMs?)  |  await ctx.awaitReaction(filterFnOrOpts?, timeoutMs?)',
    'Pauses script execution to wait for a follow-up reply or emoji reaction from the user.',
  );

  doc.addSection(
    '6',
    'Roles, Role Permissions, Moderation & Persistent Storage',
    'Create and customize non-staff roles, configure role permissions, assign roles, moderate members, and persist data.',
  );
  doc.addSubheading('Creating & Configuring Roles + Role Permissions');
  doc.addApiItem(
    'await ctx.createRole({ name, color, hoist, showTag, autoAssignOnJoin, permissions })',
    'Creates a new non-staff role at the safe bottom rank with custom styling and permissions. Staff/privileged role names & permissions are automatically blocked/stripped.',
  );
  doc.addApiItem(
    'await ctx.setRolePerms(roleRef, permissions, { merge? })  |  await ctx.setRolePermissions(...)',
    'Updates permissions on any non-staff role (merges by default). Blocks modifying existing staff roles or enabling staff/moderation permissions.',
  );
  doc.addApiItem(
    'await ctx.updateRole(roleRef, patch)  |  await ctx.editRole(roleRef, patch)  |  await ctx.deleteRole(roleRef)  |  ctx.getRolePerms(roleRef)',
    'Edits name, color, gradient, hoist, tag, or permissions on non-staff roles, deletes non-staff roles, or reads a role permission object.',
  );
  doc.addApiItem(
    'await ctx.addRole(roleRef, memberRef?)  |  await ctx.removeRole(roleRef, memberRef?)  |  await ctx.toggleRole(roleRef, memberRef?)',
    'Assigns, removes, or toggles non-staff roles by name or ID. Staff/privileged roles (Administrator, Manage Roles, Kick/Ban, Mod/Admin/Staff/Owner) cannot be assigned by bots.',
  );
  doc.addApiItem(
    'await ctx.hasRole(roleRef, memberRef?)  |  await ctx.getMemberRoles(memberRef?)  |  ctx.listRoles()',
    'Checks role membership or lists server roles.',
  );
  doc.addSubheading('Moderation, Economy & Bot Database');
  doc.addApiItem(
    'await ctx.kick(memberRef, reason?)  |  await ctx.ban(memberRef, reason?)  |  await ctx.unban(userId)  |  await ctx.timeout(seconds, memberRef?)',
    'Moderation helpers supporting kick, ban, unban, and timed mutes.',
  );
  doc.addApiItem(
    'await ctx.setNickname(nickname, memberRef?)  |  await ctx.giveStars(amount, memberRef?)  |  await ctx.giveXp(amount, memberRef?)',
    'Updates member server nicknames or rewards users with Talky Stars & XP.',
  );
  doc.addApiItem(
    'await ctx.db.get(k, def?) | set(k, v) | incr(k, by?) | has(k) | keys(prefix?) | push(k, item, max?) | delete(k) | deletePrefix(p) | all()',
    'Isolated per-bot, per-server persistent Firebase RTDB storage with atomic counters and array helpers.',
  );

  doc.addSection(
    '7',
    'Channel & Role Permission Keys Reference',
    'Use these boolean keys inside ctx.setChannelPerms(...) and non-staff ctx.createRole / ctx.setRolePerms calls.',
  );
  doc.addParagraph(
    'Channel Overwrite Keys (ctx.setChannelPerms / roleOverwrites / userOverwrites): viewChannel, readMessageHistory, sendMessages, replyMessages, editOwnMessages, deleteOwnMessages, addReactions, useExternalEmojis, attachFiles, sendGifsAndStickers, sendVoiceMessages, embedLinks, useRichFormatting, createPolls, useSlashCommands, useBotComponents, startDuels, mentionEveryone, mentionRoles, sendInLocked, manageMessages, pinMessages, manageChannel, connectVoice, speakVoice, videoVoice, screenShareVoice, useSoundboard, prioritySpeaker, muteVoiceMembers, deafenVoiceMembers, disconnectVoiceMembers, moveVoiceMembers.',
  );
  doc.addParagraph(
    'Safe Non-Staff Role Permissions (ctx.createRole / ctx.setRolePerms): viewChannels, readMessageHistory, sendMessages, replyMessages, editOwnMessages, deleteOwnMessages, addReactions, useExternalEmojis, attachFiles, sendGifsAndStickers, sendVoiceMessages, embedLinks, useRichFormatting, createPolls, useSlashCommands, useBotComponents, startDuels, giftStars, mentionRoles, createInvites, changeOwnNickname, connectVoice, speakVoice, videoVoice, screenShareVoice, useSoundboard.',
  );
  doc.addParagraph(
    'Blocked Staff Role Permissions (reserved for Server Owners & Admins): administrator, manageServer, manageServerTheme, manageRoles, manageAutoMod, manageChannels, manageChannelLocks, createTempChannels, manageEmojis, manageBots, manageWebhooksAndIntegrations, manageMessages, pruneMessages, pinMessages, sendInLocked, assignRoles, kickMembers, banMembers, timeoutMembers, manageNicknames, manageOnboarding, viewAuditLogs, viewServerInsights, bypassAutoMod, bypassSlowmode, mentionEveryone, prioritySpeaker, muteVoiceMembers, deafenVoiceMembers, disconnectVoiceMembers, moveVoiceMembers.',
  );

  doc.addSection(
    '8',
    'Full Working Example: Private Expiring Ticket Bot',
    'Combines Slash Command field boxes, private temporary channels, role allowlists, embeds, and interactive close/extend buttons.',
  );
  doc.addCodeBlock(
`bot.prefix('/');

bot.command('ticket', {
  description: 'Open a private support ticket visible only to you and staff',
  options: [
    { name: 'action', type: 'choice', required: true, choices: [
      { name: 'Create Ticket', value: 'create' },
      { name: 'Close Ticket', value: 'close' },
    ]},
    { name: 'reason', type: 'string', description: 'Describe your issue' },
    { name: 'minutes', type: 'integer', default: 60, min: 5, max: 720 },
  ],
}, async (ctx) => {
  if (ctx.getString('action') === 'close') {
    if (!ctx.channel?.isTemporary) return ctx.reply('Run this inside a ticket channel.');
    await ctx.deleteChannel(ctx.channel.id);
    return;
  }

  const reason = ctx.getString('reason', 'Need assistance');
  const mins = ctx.getNumber('minutes', 60);
  const ch = await ctx.createTempChannel({
    name: 'ticket-' + ctx.author.username,
    durationSeconds: mins * 60,
    allowedUsers: [ctx.author.id],
    allowedRoles: ['Developer', 'Moderator', 'Admin'],
    topic: 'Ticket for ' + ctx.author.displayName + ' - ' + reason,
  });
  if (!ch) return ctx.reply('Could not create ticket channel.');

  await ctx.sendTo(ch.id, '', {
    embeds: [bot.ui.embed({
      title: 'Private Support Ticket',
      description: 'Opened by @' + ctx.author.username + '\\nReason: ' + reason,
      color: '#5865F2',
      footer: 'Expires in ' + mins + ' minutes',
    })],
    components: [bot.ui.row(
      bot.ui.button({ id: 'ticket_extend', label: '+30m', style: 'primary' }),
      bot.ui.button({ id: 'ticket_close', label: 'Close Ticket', style: 'danger' }),
    )],
  });
  await ctx.reply('Created private channel #' + ch.name);
});

bot.button('ticket_extend', async (ctx) => {
  if (!ctx.channel?.id) return;
  await ctx.extendTempChannel(ctx.channel.id, 1800);
  await ctx.reply('Extended ticket duration by 30 minutes.');
});

bot.button('ticket_close', async (ctx) => {
  if (!ctx.channel?.id) return;
  await ctx.updateMessage({
    content: 'Closing ticket...',
    components: [bot.ui.row(
      bot.ui.button({ id: 'ticket_closed', label: 'Closed', style: 'secondary', disabled: true }),
    )],
  });
  await ctx.deleteChannel(ctx.channel.id);
});`
  );

  doc.addSection(
    '9',
    'Full Working Example: Voice Room, Role & Channel Perms',
    'Creates a custom non-staff role with role permissions, spins up a private Voice Channel, and sets channel permission overwrites.',
  );
  doc.addCodeBlock(
`bot.command('createvip', {
  description: 'Create a VIP role + private voice room with custom perms',
  options: [{ name: 'name', type: 'string', default: 'VIP Lounge' }],
}, async (ctx) => {
  const roleRes = await ctx.createRole({
    name: ctx.getString('name', 'VIP Lounge'),
    color: '#f59e0b',
    hoist: true,
    permissions: { sendMessages: true, connectVoice: true, speakVoice: true, screenShareVoice: true },
  });
  if (!roleRes.ok || !roleRes.role) return ctx.reply(roleRes.error || 'Role error');

  await ctx.setRolePerms(roleRes.role.id, { useSoundboard: true, attachFiles: true });

  const vc = await ctx.createVoiceChannel({
    name: 'VIP Voice',
    private: true,
    allowedRoles: [roleRes.role.id],
  });
  if (vc.channel) {
    await ctx.setChannelPerms(roleRes.role.id, {
      viewChannel: true,
      connectVoice: true,
      speakVoice: true,
      videoVoice: true,
    }, vc.channel.id);
  }
  await ctx.addRole(roleRes.role.id, ctx.user);
  await ctx.reply('Created role ' + roleRes.role.name + ' & Voice Channel ' + (vc.channel?.name || ''));
});`
  );

  return doc.toPdfBytes();
}

export function downloadBotApiDocumentationPdf(botName?: string): void {
  const bytes = buildBotApiReferencePdfBytes(botName);
  const bufferCopy = new Uint8Array(bytes.byteLength);
  bufferCopy.set(bytes);
  const blob = new Blob([bufferCopy], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeBotSlug = botName
    ? `-${botName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`
    : '';
  a.href = url;
  a.download = `Talky-v3-Bot-API-Reference${safeBotSlug}.pdf`;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}
