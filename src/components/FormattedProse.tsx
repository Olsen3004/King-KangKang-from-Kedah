import React from 'react';
import {
  isTrailingPunctuationOnly,
  parseProseBlocks,
  TextSpan,
} from '../utils/speechSync';

interface FormattedProseProps {
  text: string;
  activeWordIndex?: number | null;
}

function renderSpanWords(
  span: TextSpan,
  wordCursor: { value: number },
  prevEndedWithSpace: { value: boolean },
  activeWordIndex: number | null | undefined,
  keyPrefix: string,
): React.ReactNode {
  const isTracking = typeof activeWordIndex === 'number' && activeWordIndex >= 0;
  if (!isTracking) {
    if (span.kind === 'bold') {
      return (
        <strong key={keyPrefix} className="font-semibold text-[#1C1917]">
          {span.text}
        </strong>
      );
    }
    if (span.kind === 'italic') {
      return (
        <em key={keyPrefix} className="italic text-[#44403C]">
          {span.text}
        </em>
      );
    }
    return <React.Fragment key={keyPrefix}>{span.text}</React.Fragment>;
  }

  const tokens = span.text.split(/(\s+)/);
  const renderedTokens = tokens.map((tok, tIdx) => {
    if (!tok) return null;
    if (/^\s+$/.test(tok)) {
      prevEndedWithSpace.value = true;
      return <React.Fragment key={`${keyPrefix}-s-${tIdx}`}>{tok}</React.Fragment>;
    }

    let myIndex: number;
    if (
      !prevEndedWithSpace.value &&
      wordCursor.value > 0 &&
      isTrailingPunctuationOnly(tok)
    ) {
      myIndex = wordCursor.value - 1;
    } else {
      myIndex = wordCursor.value;
      wordCursor.value += 1;
    }
    prevEndedWithSpace.value = false;

    const isCurrent = myIndex === activeWordIndex;
    const isPast = myIndex < (activeWordIndex ?? -1);

    return (
      <span
        key={`${keyPrefix}-w-${tIdx}-${myIndex}`}
        data-word-index={myIndex}
        data-active-word={isCurrent ? 'true' : undefined}
        className={
          isCurrent
            ? 'rounded bg-[#FDE68A]/85 px-0.5 text-[#1C1917] shadow-[0_1px_0_#D97706] transition-colors duration-75'
            : isPast
              ? 'text-[#1C1917] transition-colors duration-150'
              : 'text-[#57534E] transition-colors duration-150'
        }
      >
        {tok}
      </span>
    );
  });

  if (span.kind === 'bold') {
    return (
      <strong key={keyPrefix} className="font-semibold text-[#1C1917]">
        {renderedTokens}
      </strong>
    );
  }
  if (span.kind === 'italic') {
    return (
      <em key={keyPrefix} className="italic text-[#44403C]">
        {renderedTokens}
      </em>
    );
  }
  return <React.Fragment key={keyPrefix}>{renderedTokens}</React.Fragment>;
}

export const FormattedProse = React.memo(function FormattedProse({
  text,
  activeWordIndex = null,
}: FormattedProseProps) {
  const blocks = parseProseBlocks(text);
  const wordCursor = { value: 0 };

  return (
    <div className="space-y-2.5 text-[15px] leading-[1.65] text-[#292524]">
      {blocks.map((block, idx) => {
        if (block.isNumberedList) {
          return (
            <ol key={idx} className="list-decimal space-y-1.5 pl-5">
              {block.lines.map((lineSpans, lIdx) => {
                const prevEndedWithSpace = { value: true };
                return (
                  <li key={lIdx}>
                    {lineSpans.map((span, sIdx) =>
                      renderSpanWords(
                        span,
                        wordCursor,
                        prevEndedWithSpace,
                        activeWordIndex,
                        `b${idx}-l${lIdx}-s${sIdx}`,
                      ),
                    )}
                  </li>
                );
              })}
            </ol>
          );
        }

        return (
          <p key={idx}>
            {block.lines.map((lineSpans, lIdx) => {
              const prevEndedWithSpace = { value: true };
              return (
                <React.Fragment key={lIdx}>
                  {lIdx > 0 && <br />}
                  {lineSpans.map((span, sIdx) =>
                    renderSpanWords(
                      span,
                      wordCursor,
                      prevEndedWithSpace,
                      activeWordIndex,
                      `b${idx}-l${lIdx}-s${sIdx}`,
                    ),
                  )}
                </React.Fragment>
              );
            })}
          </p>
        );
      })}
    </div>
  );
});
