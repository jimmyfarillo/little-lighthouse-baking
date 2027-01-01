import React, { useEffect, useState } from 'react';
import he from 'he';

import '../../css/admin/manage/notices.scss';

import Api from 'Shared/Api';
import { formatText } from 'Shared/placeholders';
import { __wprm } from 'Shared/Translations';
import ManageIcon from './table/icons';
import Tip from './table/Tip';

const youtubeNotice = 'youtube_metadata_setup';
const canCollapse = notice => 'error' !== notice.status && ! notice.urgent;

/**
 * Links a notice can show as buttons: { label, url, primary }. Only http(s) and relative URLs.
 */
const getActions = ( notice ) => {
    if ( ! Array.isArray( notice.actions ) ) {
        return [];
    }

    return notice.actions.filter( ( action ) => action && 'string' === typeof action.label && 'string' === typeof action.url && /^(https?:\/\/|\/(?!\/))/i.test( action.url ) );
};

// A short version is optional. Notices with inline links and no summary always show in full.
const NoticeText = ( { notice } ) => {
    const [ expanded, setExpanded ] = useState( false );
    return (
        <div className="wprm-admin-notice-text">
            <div className="wprm-admin-notice-copy" dangerouslySetInnerHTML={ { __html: expanded || ! notice.summary ? notice.text : notice.summary } } />
            {
                notice.summary &&
                <button type="button" className="button-link" aria-expanded={ expanded } onClick={ () => setExpanded( ! expanded ) }>
                    { expanded ? __wprm( 'Hide details' ) : __wprm( 'Details' ) }
                </button>
            }
        </div>
    );
};

const BLOCK_TAGS = /^(?:address|article|aside|blockquote|br|dd|div|dl|dt|fieldset|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|table|td|th|tr|ul)$/i;

// Strip HTML without cutting off tags at `>` inside quoted attribute values.
const stripHtml = ( input ) => {
    const html = `${ input }`;
    let out = '';
    let i = 0;

    while ( i < html.length ) {
        if ( '<' === html[ i ] ) {
            if ( html.startsWith( '<!--', i ) ) {
                const end = html.indexOf( '-->', i + 4 );
                if ( -1 === end ) {
                    break;
                }
                i = end + 3;
                continue;
            }

            const nextChar = html[ i + 1 ];
            if ( nextChar && /[a-zA-Z/!?]/.test( nextChar ) ) {
                let j = i + 1;
                let quote = '';
                while ( j < html.length ) {
                    const ch = html[ j ];
                    if ( quote ) {
                        if ( ch === quote ) {
                            quote = '';
                        }
                    } else if ( '"' === ch || "'" === ch ) {
                        quote = ch;
                    } else if ( '>' === ch ) {
                        break;
                    }
                    j++;
                }

                if ( j < html.length && '>' === html[ j ] ) {
                    const tagMatch = html.slice( i + 1, j ).match( /^\/?\s*([a-zA-Z][a-zA-Z0-9-]*)/ );
                    if ( tagMatch && BLOCK_TAGS.test( tagMatch[ 1 ] ) ) {
                        out += ' ';
                    }
                    i = j + 1;
                    continue;
                }
            }
        }

        out += html[ i ];
        i++;
    }

    return he.decode( out ).replace( /\s+/g, ' ' ).trim();
};

// What the collapsed bar calls a notice: its title, or the start of its text without one.
const getPreview = ( notice ) => {
    if ( notice.title ) {
        return `${ notice.title }`;
    }
    return stripHtml( notice.summary || notice.text || '' );
};

/**
 * One line that says how many notices there are, with the notices themselves in a drawer below
 * it. The drawer's contents stay mounted, so a notice keeps its state when the bar closes.
 */
const NoticesStrip = ( { notices, children } ) => {
    const [ open, setOpen ] = useState( false );
    const count = notices.length;
    const preview = notices.map( getPreview ).filter( Boolean ).join( ' · ' );

    return (
        <div className={ `wprm-admin-notices-strip${ open ? ' wprm-admin-notices-strip-open' : '' }` }>
            <div className="wprm-admin-notices-bar">
                <span className="wprm-admin-notices-count" aria-hidden="true">{ count }</span>
                <strong id="wprm-admin-notices-label" className="wprm-admin-notices-label">
                    { 1 === count ? __wprm( '1 thing to look at' ) : formatText( __wprm( '%count% things to look at' ), { count } ) }
                </strong>
                <span className="wprm-admin-notices-preview">{ preview }</span>
                <button
                    type="button"
                    className="wprm-admin-notices-toggle"
                    aria-expanded={ open }
                    aria-controls="wprm-admin-notices-drawer"
                    aria-describedby="wprm-admin-notices-label"
                    onClick={ () => setOpen( ! open ) }
                >
                    { open ? __wprm( 'Hide' ) : __wprm( 'Review' ) }
                    <ManageIcon type="chevronDown" />
                </button>
            </div>
            <div id="wprm-admin-notices-drawer" className="wprm-admin-notices-drawer" hidden={ ! open }>
                { children }
            </div>
        </div>
    );
};

/**
 * Keep short notices on one line. A named dismissal is a choice alongside the actions
 * (like "Keep the current look"). Otherwise use the usual close button.
 *
 * The Manage screen shows all notices. Other screens (dashboard, settings) pass a location and
 * only show the notices that list it in their location.
 *
 * With `collapsible` (the Manage screen, where the table needs the room) errors and urgent
 * notices stay in full above the bar.
 *
 * The classes wprm-admin-manage-notices, wprm-admin-notice, wprm-admin-notice-content,
 * wprm-admin-notice-title, wprm-admin-notice-text and wprm-admin-notice-dismiss stay, for
 * code and styles that rely on them.
 */
const Notices = ( { location, collapsible = false } ) => {
    const [ dismissed, setDismissed ] = useState( [] );
    const notices = 'undefined' !== typeof wprm_admin_modal && Array.isArray( wprm_admin_modal.notices ) ? wprm_admin_modal.notices : [];
    const shown = notices.filter( ( notice ) => notice && ! notice.dismissed && ! dismissed.includes( notice ) )
        .filter( ( notice ) => ! location || ( Array.isArray( notice.location ) && notice.location.includes( location ) ) );

    const remove = ( notice ) => {
        const active = document.activeElement;
        const row = active?.closest( '.wprm-admin-notice' );
        const activeToggle = active?.closest( '.wprm-admin-notices-toggle' );
        const pageFallback = ( element ) => element?.closest( '#wprm-admin-manage, .wprm-home, .wprm-tools-page' )?.querySelector(
            '#wprm-admin-manage-content button:not(:disabled), .wprm-home-tabs [aria-current], .wprm-home-start button, .wprm-tools-search input'
        );

        if ( row && row.dataset.notice === notice.id ) {
            // The bar is not a notice: after the last full notice above it, focus goes to its button.
            const adjacent = [ row.nextElementSibling, row.previousElementSibling ].find( ( element ) => element?.matches( '.wprm-admin-notice' ) );
            const toggle = row.parentElement.querySelector( ':scope > .wprm-admin-notices-strip .wprm-admin-notices-toggle' );
            const next = adjacent || toggle || pageFallback( row );
            next?.focus();
        } else if ( activeToggle && collapsible && canCollapse( notice ) ) {
            // Focus is on the toggle while the last collapsed notice disappears asynchronously.
            const remainingCollapsed = shown.filter( ( item ) => item !== notice && canCollapse( item ) );
            if ( 0 === remainingCollapsed.length ) {
                const remainingVisible = activeToggle.closest( '.wprm-admin-manage-notices' )?.querySelector( ':scope > .wprm-admin-notice' );
                const next = remainingVisible || pageFallback( activeToggle );
                next?.focus();
            }
        }
        notice.dismissed = true;
        setDismissed( ( current ) => [ ...current, notice ] );
    };

    // Setup can also finish inside a recipe opened over this page.
    const youtube = shown.find( notice => youtubeNotice === notice.id );
    useEffect( () => {
        if ( ! youtube ) { return; }
        const resolved = () => remove( youtube );
        document.addEventListener( 'wprm:youtube-resolved', resolved );
        return () => document.removeEventListener( 'wprm:youtube-resolved', resolved );
    }, [ youtube, shown.length, collapsible ] );

    if ( ! shown.length ) {
        return null;
    }

    const dismiss = async ( notice ) => {
        if ( ! notice.id || await Api.general.dismissNotice( notice.id ) ) {
            remove( notice );
        }
    };

    const renderNotice = ( notice, index ) => {
        const dismissable = false !== notice.dismissable;
        const title = notice.title ? `${ notice.title }` : '';
        const actions = getActions( notice );
        const choice = actions.length > 0 && notice.dismiss_label;
        const status = [ 'success', 'error' ].includes( notice.status ) ? notice.status : ( dismissable && ! notice.urgent ? '' : 'warning' );
        const icon = 'success' === status ? 'check' : ( status ? 'warning' : 'megaphone' );

        return (
            <div
                className={ `wprm-admin-notice${ status ? ' wprm-admin-notice-' + status : '' }${ actions.length ? ' wprm-admin-notice-actionable' : '' }` }
                role={ 'error' === status ? 'alert' : 'success' === status ? 'status' : 'group' }
                aria-label={ title || undefined }
                tabIndex={ -1 }
                key={ notice.id || index }
                data-notice={ notice.id || undefined }
            >
                <ManageIcon type={ icon } className="wprm-admin-notice-icon" />
                <div className="wprm-admin-notice-content">
                    { title && <strong className="wprm-admin-notice-title">{ title }</strong> }{ ' ' }
                    <NoticeText notice={ notice } />
                    {
                        0 < actions.length
                        &&
                        <div className="wprm-admin-notice-actions">
                            {
                                notice === youtube && wprm_admin_modal.youtube_setup && 'wprm_settings' !== location
                                ? <button
                                    type="button"
                                    className="button button-secondary button-compact"
                                    aria-haspopup="dialog"
                                    onClick={ () => window.WPRM_Modal.open( 'youtube-setup' ) }
                                >{ __wprm( 'Set up YouTube details' ) }</button>
                                : actions.map( ( action, actionIndex ) => (
                                    <a
                                        key={ actionIndex }
                                        className={ `button ${ action.primary ? 'button-primary' : 'button-secondary' } button-compact` }
                                        href={ action.url }
                                    >{ action.label }</a>
                                ) )
                            }
                            {
                                dismissable && choice
                                &&
                                <button
                                    type="button"
                                    className="button button-secondary button-compact"
                                    onClick={ () => dismiss( notice ) }
                                >{ notice.dismiss_label }</button>
                            }
                        </div>
                    }
                </div>
                {
                    dismissable && ! choice
                    &&
                    <div className="wprm-admin-notice-dismiss">
                        <Tip text={ __wprm( 'Dismiss' ) }>
                            <button
                                type="button"
                                className="wprm-manage-icon-button"
                                aria-label={ title ? `${ __wprm( 'Dismiss' ) }: ${ title }` : __wprm( 'Dismiss this notice' ) }
                                onClick={ () => dismiss( notice ) }
                            >
                                <ManageIcon type="close" />
                            </button>
                        </Tip>
                    </div>
                }
            </div>
        );
    };

    const collapsed = collapsible ? shown.filter( canCollapse ) : [];

    return (
        <div className="wprm-admin-manage-notices">
            { shown.filter( ( notice ) => ! collapsed.includes( notice ) ).map( renderNotice ) }
            {
                0 < collapsed.length
                &&
                <NoticesStrip notices={ collapsed }>{ collapsed.map( renderNotice ) }</NoticesStrip>
            }
        </div>
    );
};

export default Notices;
