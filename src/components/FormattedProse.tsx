import React from 'react';
import { parseProseBlocks, TextSpan } from '../utils/speechSync';

function wrapSpan(span: TextSpan, key: string) {
  if (span.kind === 'bold') return <strong key={key} className="font-semibold text-[#1C1917]">{span.text}</strong>;
  if (span.kind === 'italic') return <em key={key} className="italic pr-0.5 text-[#44403C]">{span.text}</em>;
  return <React.Fragment key={key}>{span.text}</React.Fragment>;
}

export const FormattedProse = React.memo(function FormattedProse({ text }: { text: string }) {
  const renderLine = (spans: TextSpan[], key: string) =>
    spans.map((s, si) => wrapSpan(s, `${key}-s${si}`));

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
