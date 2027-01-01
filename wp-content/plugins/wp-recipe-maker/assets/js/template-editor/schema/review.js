/**
 * What a publication does for the people who read the site, from the server's review. No React.
 */

/**
 * What the posts, lists and places that keep showing the open template see after publishing. An own
 * version or a separate copy leaves the template itself as it is, but it can still follow the site
 * styles the publication changes.
 *
 * @param {object} review Review from the server.
 * @return {string} change (the edited template), styles (only the site styles) or none.
 */
export function templateReach( review ) {
	if ( review.contentChanges && ! review.ownVersion ) {
		return 'change';
	}
	return stylesReach( review ).some( ( entry ) => entry.slug === review.template.slug ) ? 'styles' : 'none';
}

/**
 * The templates the site style changes of a publication reach.
 *
 * @param {object} review Review from the server.
 * @return {Array} List of { slug, name, roles, places }.
 */
export function stylesReach( review ) {
	return ( review.siteStyles && review.siteStyles.effects && review.siteStyles.effects.templates ) || [];
}
