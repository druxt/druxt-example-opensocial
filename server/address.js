import { isIP } from 'node:net'

/**
 * The address of a visitor, which a visitor can't make up.
 *
 * Each proxy in front of the site adds the address it was asked from to the end
 * of `X-Forwarded-For`. Whatever a visitor sent in that header themselves is to
 * the left of those. So this counts from the right, over as many proxies as the
 * host says it has, and never looks further left.
 *
 * @param {object} req - The request.
 * @param {number|string} [proxies] - How many proxies the host has. With none,
 *   the header is the visitor's own word, and only the connection counts.
 * @returns {string} The address.
 */
export const addressOf = ({ headers, socket }, proxies = process.env.PROXIES) => {
  const passed = String(headers['x-forwarded-for'] || '')
    .split(',')
    .map((address) => address.trim())
  const count = Number(proxies) || 0
  const named = count > 0 ? passed[passed.length - count] : ''
  return isIP(named || '') ? named : (socket || {}).remoteAddress || ''
}
