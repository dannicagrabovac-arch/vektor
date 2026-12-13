import Icon from './Icon';

// Mali, bezbedan renderer za tekst lekcija/zadataka (bez dangerouslySetInnerHTML).
// Podržano: ## naslovi, **podebljano**, *kurziv*, `kod`, ``` blok ```, - liste, [tekst](http-link),
// ![opis](slika), i "> Savet: ..." kao kartica sa savetom.

const SAFE_URL = /^(https?:\/\/|\/)[^\s]*$/i;

function inline(text, keyPrefix) {
  const out = [];
  const re = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\))/g;
  let last = 0;
  let m;
  let i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    const k = `${keyPrefix}-${i++}`;
    if (t.startsWith('**')) out.push(<b key={k}>{t.slice(2, -2)}</b>);
    else if (t.startsWith('`')) out.push(<code key={k}>{t.slice(1, -1)}</code>);
    else if (t.startsWith('![')) {
      const mm = /!\[([^\]]*)\]\(([^)]+)\)/.exec(t);
      if (SAFE_URL.test(mm[2])) out.push(<img key={k} src={mm[2]} alt={mm[1]} />);
    } else if (t.startsWith('[')) {
      const mm = /\[([^\]]+)\]\(([^)]+)\)/.exec(t);
      if (SAFE_URL.test(mm[2])) out.push(<a key={k} href={mm[2]} target="_blank" rel="noreferrer noopener">{mm[1]}</a>);
      else out.push(mm[1]);
    } else out.push(<i key={k}>{t.slice(1, -1)}</i>);
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function parseHeadings(src = '') {
  return src
    .split('\n')
    .filter((l) => /^##\s+/.test(l))
    .map((l, i) => ({ id: `h-${i}`, text: l.replace(/^##\s+/, '').trim() }));
}

export default function Markdown({ source = '' }) {
  const lines = source.replace(/\r/g, '').split('\n');
  const blocks = [];
  let i = 0;
  let h = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i++;
      continue;
    }
    if (line.startsWith('```')) {
      const buf = [];
      i++;
      while (i < lines.length && !lines[i].startsWith('```')) buf.push(lines[i++]);
      i++;
      blocks.push(<pre key={blocks.length}><code>{buf.join('\n')}</code></pre>);
    } else if (/^##\s+/.test(line)) {
      blocks.push(<h2 key={blocks.length} id={`h-${h++}`}>{inline(line.replace(/^##\s+/, ''), `h${blocks.length}`)}</h2>);
      i++;
    } else if (/^###\s+/.test(line)) {
      blocks.push(<h3 key={blocks.length}>{inline(line.replace(/^###\s+/, ''), `h${blocks.length}`)}</h3>);
      i++;
    } else if (/^[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^[-*]\s+/, ''));
      blocks.push(<ul key={blocks.length}>{items.map((t, k) => <li key={k}>{inline(t, `l${blocks.length}-${k}`)}</li>)}</ul>);
    } else if (line.startsWith('>')) {
      const buf = [];
      while (i < lines.length && lines[i].startsWith('>')) buf.push(lines[i++].replace(/^>\s?/, ''));
      blocks.push(
        <div key={blocks.length} className="callout">
          <span style={{ flex: 'none', width: 40, height: 40, borderRadius: 13, display: 'grid', placeItems: 'center', background: '#FFFFFF66', color: 'inherit' }}><Icon name="star" size={20} /></span>
          <p>{inline(buf.join(' '), `c${blocks.length}`)}</p>
        </div>,
      );
    } else {
      const buf = [];
      while (i < lines.length && lines[i].trim() && !/^(```|##|###|[-*]\s|>)/.test(lines[i])) buf.push(lines[i++]);
      blocks.push(<p key={blocks.length}>{inline(buf.join(' '), `p${blocks.length}`)}</p>);
    }
  }
  return <div className="md">{blocks}</div>;
}
