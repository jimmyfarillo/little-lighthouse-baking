const plansUrl = 'https://bootstrapped.ventures/wp-recipe-maker/get-the-plugin/';

// Some IDs come from filterable tables, settings or template blocks. Only include known
// product features, never custom slugs, translated labels or data from the edited recipe.
const features = {
    'recipe-editor': [
        'plans', 'advanced-servings', 'nutrition', 'ingredient-links', 'equipment-affiliate',
        'pin-image', 'unit-conversion', 'custom-fields', 'nutrition-calculation', 'products', 'ai-assistant',
    ],
    'insert-menu': [ 'duplicate-recipe', 'nutrition', 'submission', 'collections', 'saved-collection' ],
    faq: [ 'affiliate-links', 'nutrition-label', 'nutrition-calculation', 'unit-conversion', 'recipe-collections' ],
    manage: [ 'directory', 'custom-fields', 'nutrition', 'nutrients', 'collections', 'user-collections', 'recipe-submission' ],
    settings: [
        'pdf-download', 'nutrition-label', 'adjustable-servings', 'unit-conversion',
        'cook-mode', 'private-notes', 'favorites', 'recipe-collections', 'email-collection', 'recipe-submission',
        'nutrition-calculation', 'ai-assistant', 'amazon-products', 'ecommerce-products', 'translation-api',
    ],
    'template-editor': [ 'gallery', 'preview', 'locked-template' ],
    'template-add': [
        'call-to-action', 'nutrition-label', 'custom-field', 'add-to-collection', 'add-to-shopping-list',
        'favorite', 'add-products-to-cart', 'adjustable-servings', 'advanced-adjustable-servings',
        'unit-conversion', 'cook-mode', 'prevent-sleep', 'download-pdf', 'email-me', 'user-ratings-modal',
        'private-notes', 'share-options-popup', 'kitchen-timer', 'ingredient-links', 'equipment-links', 'taxonomy-term-images',
    ],
    'learn-more': [ 'button', 'icon' ],
};

/**
 * Build a purchase href only. Same tags as WPRM_Upgrade_Links::url().
 *
 * @param {string} placement   Where the link appears.
 * @param {string} feature     Built-in feature ID.
 * @param {string} tier        Target plan, if the link promotes one specific plan.
 * @param {string} destination Original plans URL from the page, if provided.
 * @return {string} URL with existing parameters and fragment preserved.
 */
export const upgradeUrl = ( placement, feature, tier, destination ) => {
    const url = destination || plansUrl;
    const [ base, ...fragment ] = url.split( '#' );
    if ( base.split( '?' )[0] !== plansUrl ) {
        return url;
    }

    let content = 'plugin';
    if ( typeof placement === 'string' && Object.prototype.hasOwnProperty.call( features, placement ) ) {
        content = features[ placement ].includes( feature ) ? `${ placement }.${ feature }` : placement;
    }
    const tags = { utm_source: 'wprm', utm_medium: 'plugin', utm_campaign: 'upgrade', utm_content: content };
    if ( [ 'premium', 'pro', 'elite' ].includes( tier ) ) {
        tags.utm_term = tier;
    }

    // Don't re-encode the original query when adding missing tags.
    const existing = new URL( base ).searchParams;
    const missing = new URLSearchParams();
    Object.entries( tags ).forEach( ( [ key, value ] ) => {
        if ( ! existing.has( key ) ) {
            missing.set( key, value );
        }
    } );
    const query = missing.toString();
    if ( ! query ) {
        return url;
    }
    const separator = /[?&]$/.test( base ) ? '' : ( base.includes( '?' ) ? '&' : '?' );
    return [ base + separator + query, ...fragment ].join( '#' );
};
