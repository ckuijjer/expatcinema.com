import type { Metadata } from 'next'

import { About } from '../../components/About'
import { defaultDescription } from '../../utils/seoMetadata'
import { getCanonicalUrl } from '../../utils/siteUrl'

export const metadata: Metadata = {
  title: 'About – Expat Cinema',
  description: defaultDescription,
  alternates: { canonical: getCanonicalUrl('/about') },
}

export default function AboutPage() {
  // the About page itself is rendered on the server: only its navigation bar
  // needs the browser, and has a Suspense of its own
  return <About />
}
