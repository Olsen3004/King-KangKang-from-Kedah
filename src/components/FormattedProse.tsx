import React from 'react';
import { isTrailingPunctuationOnly, parseProseBlocks, TextSpan } from '../utils/speechSync';

function wrapSpan(span: TextSpan, key: string, content: React.ReactNode) {
  if (span.kind === 'bold') return <strong key={key} className="font-semibold text-[#1C1917]">{content}</strong>;
  if (span.kind === 'italic') return <em key={key} className="italic pr-0.5 text-[#44403C]">{content}</em>;
  return <React.Fragment key={key}>{content}</React.Fragment>;
}

function renderSpanWords(
  span: TextSpan, wordCursor: { value: number }, prevSpace: { value: boolean }, activeWordIndex: number | null | undefined, key: string,
): React.ReactNode {
  if (typeof activeWordIndex !== 'number' || activeWordIndex < 0) return wrapSpan(span, key, span.text);

  const nodes = span.text.split(/(\s+)/).map((tok, i) => {
    if (!tok) return null;
    if (/^\s+$/.test(tok)) { prevSpace.value = true; return <React.Fragment key={`${key}-s-${i}`}>{tok}</React.Fragment>; }

    let idx: number;
    if (!prevSpace.value && wordCursor.value > 0 && isTrailingPunctuationOnly(tok)) idx = wordCursor.value - 1;
    else { idx = wordCursor.value; wordCursor.value += 1; }
    prevSpace.value = false;

    const cur = idx === activeWordIndex;
    const past = idx < activeWordIndex;
    return (
      <span key={`${key}-w-${i}-${idx}`} data-word-index={idx} data-active-word={cur ? 'true' : undefined}
        className={cur ? 'rounded bg-[#FDE68A]/85 px-0.5 text-[#1C1917] shadow-[0_1px_0_#D97706] transition-colors duration-75' : past ? 'text-[#1C1917] transition-colors duration-150' : 'text-[#57534E] transition-colors duration-150'}>
        {tok}
      </span>
    );
  });
  return wrapSpan(span, key, nodes);
}

export const FormattedProse = React.memo(function FormattedProse({ text, activeWordIndex = null }: { text: string; activeWordIndex?: number | null }) {
  const wordCursor = { value: 0 };
  const renderLine = (spans: TextSpan[], key: string) => {
    const prevSpace = { value: true };
    return spans.map((s, si) => renderSpanWords(s, wordCursor, prevSpace, activeWordIndex, `${key}-s${si}`));
  };

  return (
    <div className="space-y-2.5 text-[15px] leading-[1.65] text-[#292524]">
      {parseProseBlocks(text).map((block, bIdx) =>
        block.isNumberedList
          ? <ol key={bIdx} className="list-decimal space-y-1.5 pl-5">{block.lines.map((l, lIdx) => <li key={lIdx}>{renderLine(l, `b${bIdx}-l${lIdx}`)}</li>)}</ol>
          : <p key={bIdx}>{block.lines.map((l, lIdx) => <React.Fragment key={lIdx}>{lIdx > 0 && <br />}{renderLine(l, `b${bIdx}-l${lIdx}`)}</React.Fragment>)}</p>,
      )}
    </div>
  );
});
