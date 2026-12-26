// SPDX-License-Identifier: AGPL-3.0-or-later
/**
 *  █████╗ ██████╗  █████╗ ███████╗
 * ██╔══██╗██╔══██╗██╔══██╗██╔════╝
 * ███████║██████╔╝███████║███████╗
 * ██╔══██║██╔══██╗██╔══██║╚════██║
 * ██║  ██║██║  ██║██║  ██║███████║
 * ╚═╝  ╚═╝╚═╝  ╚═╝╚═╝  ╚═╝╚══════╝
 *
 * Copyright (C) 2025 Rıza Emre ARAS <r.emrearas@proton.me>
 *
 * This file is part of ARTEK Homepage.
 *
 * ARTEK Homepage is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

// React
import React from 'react';

// External libraries
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

// Internal modules
import { MDXLink } from '@shared/mdx/MDXPageRenderer';

interface MDXContentProps {
  content: string;
  className?: string;
}

/**
 * MDXContent Component
 *
 * @example
 * <MDXContent
 *   content={`
 *     # Heading
 *     - List item
 *     | Table | Header |
 *     | ----- | ------ |
 *   `}
 *   className="my-markdown"
 * />
 */
// A link of the text is drawn as a link of a page's text is: an address of
// this site under the language of the document, taken over in place. The
// renderer hands a component the node it read as well, which is no attribute
// of a link.
const LINKS: Components = {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  a: ({ node, ...link }) => <MDXLink {...link} />,
};

const MDXContent: React.FC<MDXContentProps> = ({ content, className = '' }) => {
  return (
    <div className={className}>
      <ReactMarkdown remarkPlugins={[remarkGfm]} components={LINKS}>
        {content}
      </ReactMarkdown>
    </div>
  );
};

export default MDXContent;
