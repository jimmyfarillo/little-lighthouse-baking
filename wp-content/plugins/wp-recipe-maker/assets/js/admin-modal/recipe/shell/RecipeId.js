import React, { useEffect, useRef, useState } from 'react';
import copy from 'copy-to-clipboard';

import { __wprm } from 'Shared/Translations';
import Tooltip from 'Shared/Tooltip';

/**
 * The ID of a saved recipe, after its name in the top bar: for shortcodes, support and other
 * tools. A click copies the number.
 *
 * @param {Object} props
 * @param {number} props.id Recipe ID.
 */
const RecipeId = ( { id } ) => {
    const [ copied, setCopied ] = useState( false );
    const timer = useRef( null );
    useEffect( () => () => window.clearTimeout( timer.current ), [] );
    // Another recipe in the same editor, like the next one of a queue.
    useEffect( () => setCopied( false ), [ id ] );

    const onClick = () => {
        // The number only, as a shortcode or a search takes it. Only says so when it worked.
        if ( ! copy( `${ id }`, { format: 'text/plain' } ) ) {
            return;
        }
        setCopied( true );
        window.clearTimeout( timer.current );
        timer.current = window.setTimeout( () => setCopied( false ), 2000 );
    };

    return (
        <>
            <Tooltip content={ copied ? __wprm( 'Copied' ) : __wprm( 'Copy recipe ID' ) }>
                <button type="button" className="wprm-recipe-editor-id" aria-label={ `${ __wprm( 'Copy recipe ID' ) }: ${ id }` } onClick={ onClick }>#{ id }</button>
            </Tooltip>
            <span className="screen-reader-text" role="status">{ copied && __wprm( 'Copied' ) }</span>
        </>
    );
};
export default RecipeId;
