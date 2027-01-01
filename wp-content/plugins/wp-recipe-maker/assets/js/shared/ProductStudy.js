import React, { useEffect, useRef, useState } from 'react';

import ApiWrapper from './ApiWrapper';
import { __wprm } from './Translations';
import '../../css/admin/product-study.scss';

// Consent is a separate, immediate action. It cannot be imported, reset or restored by Settings.
const ProductStudy = ( { initial, destination, onContinue } ) => {
    const [ choice, setChoice ] = useState( initial );
    const [ busy, setBusy ] = useState( false );
    const [ error, setError ] = useState( false );
    const [ code, setCode ] = useState( '' );
    const heading = useRef( null );
    useEffect( () => {
        heading.current?.focus();
    }, [ destination ] );

    if ( ! choice ) {
        return null;
    }
    const { status, notice } = choice;
    const pending = 'deleting' === status;
    const enrolled = [ 'active', 'paused', 'failed', 'deleting' ].includes( status );

    const act = async ( action ) => {
        setBusy( true );
        setError( false );
        const reply = await ApiWrapper.call( wprm_admin.endpoints.onboarding + '/product-study', 'POST',
            { action, notice, previous: status }, { silent: true } );
        setBusy( false );
        if ( 'code' === action && reply && reply.code ) {
            setCode( reply.code );
        } else if ( reply && reply.status ) {
            // Keep the choice when navigating between chapters without reloading.
            Object.assign( initial, reply );
            setChoice( reply );
            setCode( '' );
            if ( window.wprm_admin_modal ) {
                window.wprm_admin_modal.studyExplore = 'active' === reply.status;
            }
            if ( onContinue ) {
                onContinue();
            }
        } else {
            setError( true );
        }
    };
    const button = ( label, action ) => (
        <button type="button" className={ destination ? 'button button-hero' : 'button' } disabled={ busy } onClick={ () => act( action ) }>{ label }</button>
    );
    const details = (
        <details>
            <summary>{ __wprm( 'What’s shared and how long we keep it' ) }</summary>
            <p>{ __wprm( 'A random ID links milestones for up to 180 days. Individual records expire within 210 days. You can stop and delete them in Settings → Privacy.' ) }</p>
            <p>{ __wprm( 'We send the study ID, consent date and notice version, whether this is a fresh start, start week, time to opt in and plugin version. When you join, we check the published recipe count (0, 1–4, 5–9 or 10+) and whether any recipes were imported. We send elapsed days for each milestone and the edition for a paid activation.' ) }</p>
            <p>{ __wprm( 'No site address, recipe content, email, license keys or reader activity is included. Our service sees your server’s IP address in transit and does not store it with reports. After deletion we keep a one-way marker for eight days to block delayed reports.' ) }</p>
            <a href="https://bootstrapped.ventures/privacy-policy/" target="_blank" rel="noopener noreferrer">{ __wprm( 'Bootstrapped Ventures privacy policy' ) }</a>
        </details>
    );

    if ( destination ) {
        const next = {
            paste: __wprm( 'Paste your recipe' ),
            write: __wprm( 'Write a new recipe' ),
            example: __wprm( 'Explore the example' ),
            import: __wprm( 'Preview an import' ),
        };
        return (
            <section className="wprm-home-sharing" aria-busy={ busy }>
                <div className="wprm-home-eyebrow">{ __wprm( 'WP Recipe Maker / Optional sharing' ) }</div>
                <h1 ref={ heading } tabIndex={ -1 }>{ __wprm( 'Help us improve WP Recipe Maker?' ) }</h1>
                <p className="wprm-home-lead">{ __wprm( 'To help us see where people get stuck, can your site tell Bootstrapped Ventures when you publish or import recipes, open the upgrade panel or activate a paid license?' ) }</p>
                <p className="wprm-home-lead">{ __wprm( 'We won’t send your recipes, site address, email or license key.' ) }</p>
                { details }
                <div className="wprm-home-start-actions">
                    { button( __wprm( 'Yes, share' ), 'allow' ) }
                    { button( __wprm( 'No thanks' ), 'decline' ) }
                </div>
                { error && <p role="alert">
                    { __wprm( 'We couldn’t confirm your choice. Check your sharing status in Settings → Privacy.' ) } <button type="button" className="button-link" onClick={ onContinue }>{ __wprm( 'Continue' ) }</button>
                </p> }
                <p className="wprm-home-muted">{ __wprm( 'All features work either way. Change your choice or delete your data in Settings → Privacy.' ) }</p>
                <p className="wprm-home-start-skip">{ __wprm( 'Up next' ) } <strong>{ next[ destination ] }</strong></p>
            </section>
        );
    }

    const messages = {
        active: __wprm( 'Sharing is on. You can stop and delete your data in Settings → Privacy.' ),
        paused: __wprm( 'Sharing has paused or the study has ended. You can still delete your data.' ),
        failed: __wprm( 'Sharing stopped because delivery failed. You can still request deletion.' ),
        deleting: __wprm( 'Sharing has stopped. Deletion hasn’t been confirmed yet. You can retry now or save your deletion code.' ),
        off: __wprm( 'Sharing is off.' ),
    };

    return (
        <section className="wprm-product-study" aria-busy={ busy }>
            <h3>{ __wprm( 'Product analytics' ) }</h3>
            <div role="status">{ messages[ status ] || '' }</div>
            { ( enrolled || choice.canJoin ) && <>
                <p>{ __wprm( 'Help Bootstrapped Ventures improve setup by sharing when this site publishes 1, 5 and 10 recipes, imports recipes or activates a paid license, and when you open the editor’s upgrade panel. Sharing is optional. All features work either way.' ) }</p>
                { details }
                <div className="wprm-product-study-actions">
                    { ! enrolled && button( __wprm( 'Allow sharing' ), 'allow' ) }
                    { enrolled && ! pending && button( __wprm( 'Stop sharing and delete my data' ), 'stop' ) }
                    { pending && button( __wprm( 'Retry deletion' ), 'retry' ) }
                    { enrolled && ! code && button( __wprm( 'Show deletion code' ), 'code' ) }
                </div>
                { code && <p>
                    { __wprm( 'Keep this code private. Anyone with it can delete your study data, even after uninstalling.' ) }
                    <br /><code>{ code }</code><br />
                    <a download="wprm-deletion-code.txt" href={ 'data:text/plain;charset=utf-8,' + encodeURIComponent( code ) }>{ __wprm( 'Download deletion code' ) }</a>
                </p> }
            </> }
            { error && <p role="alert">{ __wprm( 'Could not confirm the change. Reload this page and check your sharing status.' ) }</p> }
        </section>
    );
};
export default ProductStudy;
