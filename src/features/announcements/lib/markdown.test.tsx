import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { isSafeLink, renderMarkdown } from "./markdown";

const html = (source: string) =>
  renderToStaticMarkup(<>{renderMarkdown(source, vi.fn())}</>);

describe("announcement markdown", () => {
  it("renders discord inline styles", () => {
    const out = html("**bold** *it* __under__ ~~gone~~ `code`");
    expect(out).toContain(">bold</strong>");
    expect(out).toContain(">it</em>");
    expect(out).toContain(">under</u>");
    expect(out).toContain("<s>gone</s>");
    expect(out).toContain(">code</code>");
  });

  it("renders masked and bare https links", () => {
    const out = html("[join](https://t.me/liner_app) https://liner.fm/a_b_c.");
    expect(out).toContain('href="https://t.me/liner_app"');
    expect(out).toContain('href="https://liner.fm/a_b_c"');
    expect(out).not.toContain("<em");
  });

  it("keeps unsafe links and raw html as text", () => {
    const out = html(
      "[x](javascript:alert(1)) http://a.com <img src=x onerror=alert(1)>",
    );
    expect(out).not.toContain("<a ");
    expect(out).not.toContain("<img");
    expect(isSafeLink("file:///etc/passwd")).toBe(false);
  });

  it("renders lists, headings, quotes and code blocks", () => {
    const out = html(
      "## Title\n- one\n- two\n3. three\n> quote\n```\n**raw**\n```",
    );
    expect(out).toContain("<ul");
    expect(out).toContain('start="3"');
    expect(out).toContain("<blockquote");
    expect(out).toContain("**raw**</pre>");
    expect(out).not.toContain("##");
  });
});
