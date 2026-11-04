import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { Graph } from './Graph.jsx';

export function Markdown({ children }) {
  return (
    <div className="markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={{
          a: ({ node, ...props }) => <a {...props} target="_blank" rel="noreferrer" />,
          pre: ({ children: code }) => {
            const language = code?.props?.className;
            if (language === 'language-graph') {
              return <Graph source={String(code.props.children).trim()} />;
            }
            return <pre>{code}</pre>;
          },
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
