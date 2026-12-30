import type { Metadata } from 'next'
import { Suspense } from 'react'

import { App } from '../../../../components/App'
import { JsonLd } from '../../../../components/JsonLd'
import { CityIntro } from '../../../../components/LocationIntro'
import cities from '../../../../data/city.json'
import { getCity } from '../../../../utils/getCity'
import { getScreenings } from '../../../../utils/getScreenings'
import { buildLocationBreadcrumbJsonLd } from '../../../../utils/jsonLd'
import {
  buildCityDescription,
  buildSocialMetadata,
} from '../../../../utils/seoMetadata'
import { getCanonicalUrl } from '../../../../utils/siteUrl'

export const generateStaticParams = () =>
  cities.map((city) => ({ city: city.slug }))

export async function generateMetadata({
  params,
}: {
  params: Promise<{ city: string }>
}): Promise<Metadata> {
  const { city } = await params
  const cityName = getCity(city)?.name ?? city
  const screenings = (await getScreenings()).filter(
    (screening) => screening.cinema.city.slug === city,
  )

  const title = `Foreign movies with English subtitles in ${cityName} – Expat Cinema`
  const description = buildCityDescription(cityName, screenings)

  return {
    title,
    description,
    alternates: { canonical: getCanonicalUrl(`/city/${city}`) },
    ...buildSocialMetadata(title, description),
  }
}

export default async function CityPage({
  params,
}: {
  params: Promise<{ city: string }>
}) {
  const { city } = await params
  const screenings = (await getScreenings()).filter(
    (screening) => screening.cinema.city.slug === city,
  )

  return (
    <>
      {/* outside the Suspense: its content is rendered in the browser */}
      <JsonLd
        data={buildLocationBreadcrumbJsonLd({
          slug: city,
          name: getCity(city)?.name ?? city,
        })}
      />
      {/* also outside the Suspense, to be in the HTML for search engines */}
      <CityIntro citySlug={city} />
      <Suspense>
        <App screenings={screenings} currentCity={city} />
      </Suspense>
    </>
  )
}
