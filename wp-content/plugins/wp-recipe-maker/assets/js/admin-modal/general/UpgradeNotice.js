import React from 'react';

import { __wprm } from 'Shared/Translations';
import { upgradeUrl } from 'Shared/upgradeUrl';

/**
 * Create the placeholder shown in a tool tab that needs a paid plan.
 *
 * The component is flagged so the modal can tell a placeholder from a real tool, for
 * example to avoid remembering it as the view to open next time. Premium replaces the
 * block when it provides the tool, which removes the flag with it.
 *
 * @param {string} product Name of the plan that includes the tool.
 * @param {string} feature Built-in tool ID.
 * @param {string} tier Required edition.
 * @return {Function} Placeholder component.
 */
export const createUpgradeNotice = ( product, feature, tier ) => {
    const UpgradeNotice = () => (
        <p>{ __wprm( 'This feature is only available in' ) } <a href={ upgradeUrl( 'recipe-editor', feature, tier ) } target="_blank">{ product }</a>.</p>
    );
    UpgradeNotice.isUpgradeNotice = true;

    return UpgradeNotice;
};

/**
 * Check if a tool tab block is an upgrade placeholder.
 *
 * @param {*} block Block of a tool tab.
 * @return {boolean}
 */
export const isUpgradeNotice = ( block ) => !! ( block && block.isUpgradeNotice );
