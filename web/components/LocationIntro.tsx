import Link from 'next/link'
import React from 'react'

import { css } from 'styled-system/css'

import cinemas from '../data/cinema.json'
import { getCity } from '../utils/getCity'
import { Layout } from './Layout'

const introStyle = css({
  marginTop: '16px',
  marginBottom: '8px',
  fontSize: '15px',
  lineHeight: '1.5',
  color: 'var(--text-color)',
})

const linkStyle = css({
  color: 'var(--link-color)',
  textDecoration: 'underline',
  textUnderlineOffset: '2px',
  '&:hover': { opacity: '0.75' },
})

type CinemaLink = { name: string; slug: string }

export const getCinemasInCity = (citySlug: string): CinemaLink[] =>
  cinemas
    .filter((cinema) => cinema.city === citySlug)
    .map(({ name, slug }) => ({ name, slug }))
    .sort((left, right) =>
      left.name.localeCompare(right.name, undefined, { sensitivity: 'base' }),
    )

// "A", "A and B" or "A, B and C"
const joinNodes = (nodes: React.ReactNode[]) =>
  nodes.map((node, index) => (
    <React.Fragment key={index}>
      {index === 0 ? '' : index === nodes.length - 1 ? ' and ' : ', '}
      {node}
    </React.Fragment>
  ))

const CinemaLinks = ({
  citySlug,
  list,
}: {
  citySlug: string
  list: CinemaLink[]
}) =>
  joinNodes(
    list.map(({ name, slug }) => (
      <Link
        key={slug}
        href={`/city/${citySlug}/cinema/${slug}`}
        className={linkStyle}
      >
        {name}
      </Link>
    )),
  )

// A short text for the top of a city page, rendered on the server so that it is
// in the HTML itself: the listing below it is rendered in the browser. It names
// the city and links to the cinema pages, which gives search engines something
// to read and a path to follow.
export const CityIntro = ({ citySlug }: { citySlug: string }) => {
  const cityName = getCity(citySlug)?.name ?? citySlug
  const list = getCinemasInCity(citySlug)

  return (
    <Layout>
      <p className={introStyle}>
        {list.length > 0 ? (
          <>
            Movies with English subtitles in {cityName}, at{' '}
            <CinemaLinks citySlug={citySlug} list={list} />. Expat Cinema checks
            their programmes for foreign films shown with English subtitles, and
            lists the upcoming screenings.
          </>
        ) : (
          <>
            Movies with English subtitles in {cityName}. Expat Cinema checks the
            programmes of cinemas for foreign films shown with English
            subtitles, and lists the upcoming screenings.
          </>
        )}
      </p>
    </Layout>
  )
}

// The same for a cinema page, with a link up to the city and across to the
// other cinemas in that city
export const CinemaIntro = ({
  citySlug,
  cinemaSlug,
}: {
  citySlug: string
  cinemaSlug: string
}) => {
  const cityName = getCity(citySlug)?.name ?? citySlug
  const cinemaName =
    cinemas.find((cinema) => cinema.slug === cinemaSlug)?.name ?? cinemaSlug
  const others = getCinemasInCity(citySlug).filter(
    ({ slug }) => slug !== cinemaSlug,
  )

  return (
    <Layout>
      <p className={introStyle}>
        Upcoming movies with English subtitles at {cinemaName} in {cityName}.
        See all{' '}
        <Link href={`/city/${citySlug}`} className={linkStyle}>
          movies with English subtitles in {cityName}
        </Link>
        {others.length > 0 ? (
          <>
            , or those at <CinemaLinks citySlug={citySlug} list={others} />
          </>
        ) : null}
        .
      </p>
    </Layout>
  )
}
