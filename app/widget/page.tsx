import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Embed trach.info news on your site" };

const snippet = `<div data-trach-news data-edition="hr" data-category="tech" data-limit="8"></div>
<script async src="https://trach.info/embed.js"></script>`;

const iframe = `<iframe src="https://trach.info/embed/?edition=us&limit=6" title="trach.info news"
  style="width:100%;height:500px;border:0"></iframe>`;

export default function WidgetPage() {
  return (
    <main className="wrap doc">
      <h1>Embed trach.info news</h1>
      <p>
        Free, no registration, no ads. Paste the snippet into any page. The widget lists headlines in the
        language of the edition. Each headline opens the story on trach.info, which credits and links the original
        publisher.
      </p>

      <h2>Script snippet</h2>
      <pre>{snippet}</pre>

      <h2>Plain iframe</h2>
      <pre>{iframe}</pre>

      <h2>Options</h2>
      <p>Attributes on the script snippet (<code>data-*</code>) or query parameters on the iframe address.</p>
      <ul>
        <li>
          <code>edition</code>: a two-letter country code such as <code>us</code>, <code>hr</code>, <code>de</code> or{" "}
          <code>jp</code> (40 countries, see the edition menu). If omitted, the visitor&apos;s edition is detected.
        </li>
        <li>
          <code>category</code>: <code>business</code>, <code>tech</code>, <code>science</code>, <code>sport</code>, <code>politics</code>, <code>showbiz</code>.
          Omit for all.
        </li>
        <li>
          <code>scope</code>: <code>local</code> (that country&apos;s own sources) or <code>world</code>.
        </li>
        <li>
          <code>limit</code>: 1 to 30, default 8.
        </li>
        <li>
          <code>theme</code>: <code>light</code> or <code>dark</code>. Default follows the visitor&apos;s system.
        </li>
      </ul>

      <h2>JSON</h2>
      <p>
        For your own layout, read <code>https://trach.info/api/&lt;edition&gt;.json</code>, for example{" "}
        <a href="/api/us.json">/api/us.json</a>. It is already translated into the edition&apos;s language,
        updated every few hours, and open to cross-origin requests. Please keep the link to the original article and
        credit trach.info.
      </p>

      <p>
        <Link href="/">Back to trach.info</Link>
      </p>
    </main>
  );
}
