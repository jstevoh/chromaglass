import React from 'react';
import { SALES_OPEN } from '../lib/checkoutLinks';

/*
 * Every Buy in the app and on the landing page, behind the one switch (SALES_OPEN, the owner's
 * 2026-12-09 "coming soon, prices stay, nobody orders"). While the store is open this is the
 * plain link it always was: the checkout in a new tab. While it is closed it is the same box,
 * the same size and the same data attributes, so the page keeps its layout and the checks find
 * it where they always did, but it holds no address at all (a div, so it can hold the tiles' own blocks), so there is nothing to follow, copy
 * or open in a new tab; `closed` says what it says instead (the price with "coming soon"), and
 * `data-cg-coming-soon` marks it for the checks. Not a disabled button: it is not a
 * control a visitor can press, and a screen reader reads it as the line of text it is.
 */
type Props = {
  href: string;
  className?: string;
  /** What shows while the store is closed; the open link's children otherwise. */
  closed?: React.ReactNode;
  rel?: string;
  children: React.ReactNode;
  [data: `data-${string}`]: string | boolean | undefined;
};

/** The box without its hover and press colours: a closed Buy does not light up under a pointer. */
const still = (c?: string) => (c ?? '').split(/\s+/).filter((x) => !/^(hover|active):/.test(x)).join(' ');

export const BuyLink: React.FC<Props> = ({ href, className, closed, rel, children, ...data }) =>
  SALES_OPEN ? (
    <a href={href} target="_blank" rel={rel ?? 'noopener noreferrer'} className={className} {...data}>
      {children}
    </a>
  ) : (
    <div data-cg-coming-soon="" aria-disabled="true" className={`${still(className)} cursor-default`} {...data}>
      {closed ?? children}
    </div>
  );
