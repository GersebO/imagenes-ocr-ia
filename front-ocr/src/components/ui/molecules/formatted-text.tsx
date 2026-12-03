import { Fragment } from 'react'
import { type Block, type Inline, parseMarkdown } from '@/utils/markdown'

interface FormattedTextProps {
  /** Texto en Markdown simple. Nunca se interpreta como HTML. */
  source: string
  /** Nombre accesible de la región. */
  label: string
}

function renderInline(nodes: Inline[]) {
  return nodes.map((node, index) => {
    if ('children' in node) {
      const Tag = node.type
      return <Tag key={index}>{renderInline(node.children)}</Tag>
    }
    if (node.type === 'code') {
      return (
        <code key={index} className="rounded bg-muted px-1 font-mono text-[0.9em]">
          {node.value}
        </code>
      )
    }
    return <Fragment key={index}>{node.value}</Fragment>
  })
}

const DEPTH_CLASS = ['ml-0', 'ml-5', 'ml-10', 'ml-14']

function renderBlock(block: Block, index: number) {
  if (block.type === 'heading') {
    return (
      <h3 key={index} className="font-heading text-base font-semibold">
        {renderInline(block.content)}
      </h3>
    )
  }
  if (block.type === 'code') {
    return (
      <pre key={index} className="rounded-lg bg-muted p-2 font-mono text-xs whitespace-pre-wrap">
        {block.value}
      </pre>
    )
  }
  if (block.type === 'list') {
    return (
      <ul key={index} className="flex flex-col gap-1">
        {block.items.map((item, position) => (
          <li key={position} className={`flex gap-2 ${DEPTH_CLASS[item.depth]}`}>
            <span aria-hidden={item.number === null} className="shrink-0 text-muted-foreground tabular-nums">
              {item.number === null ? '•' : `${item.number}.`}
            </span>
            <span className="min-w-0">{renderInline(item.content)}</span>
          </li>
        ))}
      </ul>
    )
  }
  return (
    <p key={index} className="whitespace-pre-line">
      {renderInline(block.content)}
    </p>
  )
}

export function FormattedText({ source, label }: FormattedTextProps) {
  return (
    <div
      data-slot="formatted-text"
      role="region"
      aria-label={label}
      tabIndex={0}
      className="flex max-h-[28rem] min-h-40 flex-col gap-3 overflow-y-auto rounded-lg border border-input px-3 py-2 text-sm leading-relaxed wrap-anywhere outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {parseMarkdown(source).map(renderBlock)}
    </div>
  )
}
