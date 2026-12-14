import { describe, it, expect } from 'vite-plus/test'
import { parseFilename } from '../../src/utils/filename-parser.js'

describe('parseFilename', () => {
  it.each([
    ['Show.S00.E01.mkv', 0, 1],
    ['Show_S00E01.mkv', 0, 1],
    ['Formula.1.2026.E13.mkv', 2026, 13],
    ['MotoGP 2026 Round14.mkv', 2026, 14],
    ['Show.EP01.2026.mkv', null, 1],
  ])('preserves the season reported by guessit for %s', (path, season, episode) => {
    expect(parseFilename(path)).toMatchObject({ type: 'episode', season, episode })
  })

  it.each([
    ['/TV/Silo/01 - 02.mkv', null],
    [String.raw`C:\TV\Silo\Season 01\01 - 02 - Pilot.mkv`, 1],
    ['file:///TV/Silo/01%20-%2002.mkv', null],
    ['Silo.S02E01E02.mkv', 2],
  ])('keeps the show and both episode numbers in %s', (path, season) => {
    expect(parseFilename(path)).toMatchObject({
      type: 'episode',
      title: 'Silo',
      season,
      episode: null,
      episodeNumbers: [1, 2],
    })
  })

  it('preserves explicit season zero for specials', () => {
    expect(parseFilename('Doctor.Who.S00E01.mkv')).toMatchObject({
      title: 'Doctor Who',
      season: 0,
      episode: 1,
    })
  })

  it.each([
    ['12.Monkeys.1995.mkv', '12 Monkeys'],
    ['28.Days.Later.2002.mkv', '28 Days Later'],
    ['The.Godfather.Part.II.1974.mkv', 'The Godfather Part II'],
  ])('retains the full movie title in %s', (path, title) => {
    expect(parseFilename(path)).toMatchObject({ type: 'movie', title })
  })

  it('keeps the part number in a movie title', () => {
    expect(parseFilename('Dune.Part.Two.2024.2160p.HDR.mkv')).toMatchObject({
      type: 'movie',
      title: 'Dune Part Two',
      year: 2024,
    })
  })

  it.each(['Apollo 13.mkv', 'Catch-22 (1970).mkv', 'Fahrenheit 451.mkv', 'Blade Runner 2049.mkv'])(
    'keeps the number in the title when the caller knows it is a movie: %s',
    (path) => {
      expect(parseFilename(path, { type: 'movie' })).toMatchObject({
        title: path.replace(/( \(\d{4}\))?\.mkv$/, ''),
        season: null,
        episode: null,
      })
    },
  )

  it('still reads an explicit season and episode under a movie hint', () => {
    expect(parseFilename('Ставка на любовь - S03E09.mp4', { type: 'movie' })).toMatchObject({
      type: 'episode',
      title: 'Ставка на любовь',
      season: 3,
      episode: 9,
    })
  })

  it('parses TV episode filenames', () => {
    const result = parseFilename('Breaking.Bad.S01E02.1080p.WEB-DL.mkv')
    expect(result.type).toBe('episode')
    expect(result.season).toBe(1)
    expect(result.episode).toBe(2)
    expect(result.title).toBe('Breaking Bad')
  })

  it('parses movie filenames with a year', () => {
    const result = parseFilename('/movies/Inception.2010.1080p.BluRay.mkv')
    expect(result.type).toBe('movie')
    expect(result.year).toBe(2010)
    expect(result.title).toBe('Inception')
  })

  it('decodes file:// URLs', () => {
    const result = parseFilename('file:///Users/me/Inception%202010.mkv')
    expect(result.title?.toLowerCase()).toContain('inception')
  })

  it('falls back to a cleaned filename when nothing matches', () => {
    const result = parseFilename('something.weird.txt')
    expect(result.title).toBeTruthy()
  })

  it('recovers the episode from "Show - NN [tags with year]" anime names', () => {
    const result = parseFilename('Dungeon Meshi - 03 [WEB-DL 1080p 2024].mkv')
    expect(result.type).toBe('episode')
    expect(result.title).toBe('Dungeon Meshi')
    expect(result.episode).toBe(3)
    expect(result.season).toBeNull()
    expect(result.year).toBe(2024)
  })

  it('keeps 4-digit trailing numbers as movie years, not episodes', () => {
    const result = parseFilename('Some Movie - 1984 [1080p].mkv')
    expect(result.type).toBe('movie')
    expect(result.episode).toBeNull()
  })

  it('does not mirror the year into season for EPnn.YYYY anime releases', () => {
    const result = parseFilename(
      'Tongari.Boushi.no.Atelier.EP01.2026.1080p.WEB-DL.AAC2.0.x264-tG1R0.mkv',
    )
    expect(result.type).toBe('episode')
    expect(result.title).toBe('Tongari Boushi no Atelier')
    expect(result.episode).toBe(1)
    expect(result.year).toBe(2026)
    expect(result.season).toBeNull()
  })
})
