import React, { useLayoutEffect, useRef, useState } from 'react';

import '../../../css/admin/modal/recipe/rows.scss';

import Tooltip from 'Shared/Tooltip';
import { __wprm } from 'Shared/Translations';

import { focusTrigger, keepFocusOnPress, useLayer } from '../recipe/shell/layers';

const quickIcons = {
    below: <path d="M8 2v12M2 8h12" />,
    delete: <path d="M2 4h12M6 4V2h4v2M3.5 4l.8 10h7.4l.8-10M6.5 7v4M9.5 7v4" />,
};

/**
 * The "⋯" menu of an ingredient, equipment or instruction row (docs/plans/archive/20.0.0-recipe-modal.md,
 * section 14): every row can be moved, inserted around, converted and deleted without
 * dragging (WCAG 2.5.7), at every screen size.
 *
 * Also the "⋯" menus of the phone and compact bars, the tablet strip's upgrade chip and the
 * History list of the top bar.
 *
 * @param {Object} props
 * @param {string} props.label           Accessible name of the button, like "Ingredient actions".
 * @param {Node}   props.buttonContent   What the button shows; "⋯" by default.
 * @param {string} props.buttonLabel     Accessible name of the button when its content doesn't
 *                                       say enough, like "⌄" or "3 of 24".
 * @param {string} props.buttonClassName Class of the button.
 * @param {string} props.className       Extra class of the menu.
 * @param {boolean|string} props.quickActions Show Insert below and Delete beside the menu.
 *                             Use "stacked" for Delete above Insert in instructions.
 * @param {boolean} props.disabled       Whether the button is disabled.
 * @param {Function} props.wrapButton    Gets the button and returns what to show in its place,
 *                                       like the button with a tooltip.
 * @param {string} props.initialFocus    Selector of the entry to focus when the menu opens,
 *                                       instead of the first.
 * @param {number} props.maxHeight       Most the menu is high, in pixels, before it scrolls.
 * @param {Array|Function} props.items Entries: { id, label, onSelect, disabled, keepFocus } or
 *                             { id, heading, items } for a labelled set, or { id, label, submenu }
 *                             for a list of destinations. keepFocus: false when the action moves focus itself.
 *                             `checked` makes an entry one of a set where one is current, and
 *                             `className` styles it. A function is called when the menu
 *                             opens, for entries that take work to list.
 */
const RowMenu = ( props ) => {
    const [ open, setOpen ] = useState( false );
    const [ position, setPosition ] = useState( null );
    const [ submenuId, setSubmenuId ] = useState( null );
    const items = ! open ? [] : 'function' === typeof props.items ? props.items() : props.items;
    const parent = submenuId && items.find( ( item ) => item.id === submenuId );
    const close = () => {
        setSubmenuId( null );
        setOpen( false );
    };
    const button = useRef( null );
    const menu = useRef( null );

    // The hidden menu starts below the viewport. Focusing it there can scroll Safari.
    useLayer( menu, {
        open: open && !! position,
        onDismiss: parent ? () => setSubmenuId( null ) : close,
        initialFocus: props.initialFocus || null,
    } );

    // Fixed, so the scrolling editor and the row's overflow never cut it off.
    useLayoutEffect( () => {
        if ( ! open || ! button.current || ! menu.current ) {
            return;
        }

        const update = () => {
            const viewport = window.visualViewport;
            const visibleTop = ( viewport ? viewport.offsetTop : 0 ) + 4;
            const visibleBottom = ( viewport ? viewport.offsetTop + viewport.height : window.innerHeight ) - 4;
            const visibleLeft = ( viewport ? viewport.offsetLeft : 0 ) + 4;
            const maxWidth = Math.max( 0, ( viewport ? viewport.width : window.innerWidth ) - 8 );
            const rect = button.current.getBoundingClientRect();
            const below = Math.max( 0, visibleBottom - rect.bottom - 4 );
            const above = Math.max( 0, rect.top - 4 - visibleTop );
            const naturalHeight = Math.min( menu.current.scrollHeight + 2, props.maxHeight || Infinity );
            const upwards = naturalHeight > below && above > below;
            const maxHeight = Math.min( visibleBottom - visibleTop, upwards ? above : below, props.maxHeight || Infinity );
            const height = Math.min( naturalHeight, maxHeight );
            const top = Math.max( visibleTop, Math.min( upwards ? rect.top - height - 4 : rect.bottom + 4, visibleBottom - height ) );
            const left = Math.max( visibleLeft, Math.min( rect.right - menu.current.offsetWidth, visibleLeft + maxWidth - menu.current.offsetWidth ) );

            const next = { top, left, maxHeight, maxWidth };
            setPosition( ( current ) => current && Object.keys( next ).every( ( key ) => next[ key ] === current[ key ] ) ? current : next );
        };

        update();
        window.addEventListener( 'scroll', update, true );
        window.addEventListener( 'resize', update );
        const viewport = window.visualViewport;
        if ( viewport ) {
            viewport.addEventListener( 'resize', update );
            viewport.addEventListener( 'scroll', update );
        }

        return () => {
            window.removeEventListener( 'scroll', update, true );
            window.removeEventListener( 'resize', update );
            if ( viewport ) {
                viewport.removeEventListener( 'resize', update );
                viewport.removeEventListener( 'scroll', update );
            }
        };
    }, [ open, submenuId ] );

    // Reuse the same popover so long destination lists also fit on phones.
    useLayoutEffect( () => {
        if ( menu.current ) {
            const target = menu.current.querySelector( submenuId ? '[data-destination]' : '[aria-haspopup="menu"]' );
            if ( target ) {
                target.focus();
            }
        }
    }, [ submenuId ] );

    const getItems = () => ( menu.current ? Array.from( menu.current.querySelectorAll( '[role^="menuitem"]:not([disabled])' ) ) : [] );

    const choose = ( item ) => {
        close();

        // Back on the button before the action runs, so a dialog it opens gives focus back there.
        if ( false !== item.keepFocus && button.current ) {
            button.current.focus();
        }
        item.onSelect();

        // Moving a row re-inserts it, which drops the focus; keep the keyboard on its menu button.
        if ( false !== item.keepFocus ) {
            window.requestAnimationFrame( () => {
                if ( button.current && button.current.isConnected && ( ! document.activeElement || document.body === document.activeElement ) ) {
                    button.current.focus();
                }
            } );
        }
    };

    // Transparent until placed, not hidden: the first entry takes focus when it opens.
    const menuStyle = position ? { position: 'fixed', ...position } : { position: 'fixed', opacity: 0 };

    const renderItem = ( item ) => (
        <button
            key={ item.id }
            type="button"
            role={ undefined === item.checked ? 'menuitem' : 'menuitemradio' }
            aria-haspopup={ item.submenu ? 'menu' : undefined }
            data-destination={ parent ? true : undefined }
            onKeyDown={ item.submenu ? ( e ) => {
                if ( 'ArrowRight' === e.key ) {
                    e.preventDefault();
                    setSubmenuId( item.id );
                }
            } : undefined }
            aria-checked={ undefined === item.checked ? undefined : !! item.checked }
            className={ `wprm-recipe-editor-row-menu-item${ item.className ? ` ${ item.className }` : '' }` }
            disabled={ !! item.disabled }
            onClick={ () => item.submenu ? setSubmenuId( item.id ) : choose( item ) }
        >{ item.label }{ item.submenu && <span aria-hidden="true"> ›</span> }</button>
    );

    const menuButton = (
        <button
            ref={ button }
            type="button"
            className={ props.buttonClassName || 'wprm-recipe-editor-row-menu-button' }
            aria-label={ props.buttonLabel || ( props.buttonContent ? undefined : ( props.label || __wprm( 'Row actions' ) ) ) }
            aria-haspopup="menu"
            aria-expanded={ open }
            disabled={ !! props.disabled }
            onClick={ ( e ) => {
                focusTrigger( e );
                setSubmenuId( null );
                setPosition( null );
                setOpen( ! open );
            } }
        >{ props.buttonContent || '⋯' }</button>
    );

    const stacked = 'stacked' === props.quickActions;
    const actions = props.quickActions ? props.items.filter( ( item ) => quickIcons[ item.id ] ) : [];
    // Put Delete above Add without changing the menu order. The menu remains the Tab stop.
    if ( stacked ) {
        actions.reverse();
    }

    return (
        <span className="wprm-recipe-editor-row-menu">
            {
                !! actions.length &&
                <span className={ stacked ? 'wprm-recipe-editor-row-stack' : 'wprm-recipe-editor-row-pair' }>
                    { actions.map( ( item ) => (
                        <Tooltip key={ item.id } content={ item.quickLabel || item.label }>
                            <button
                                type="button"
                                className="wprm-recipe-editor-row-quick"
                                data-action={ item.id }
                                tabIndex={ stacked ? -1 : undefined }
                                aria-label={ item.quickLabel || item.label }
                                disabled={ !! item.disabled }
                                onClick={ item.onSelect }
                            >
                                <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                    { quickIcons[ item.id ] }
                                </svg>
                            </button>
                        </Tooltip>
                    ) ) }
                </span>
            }
            { props.wrapButton ? props.wrapButton( menuButton ) : menuButton }
            {
                open
                &&
                <div
                    ref={ menu }
                    role="menu"
                    aria-label={ parent ? parent.label : props.label || __wprm( 'Row actions' ) }
                    className={ `wprm-recipe-editor-popover wprm-recipe-editor-row-menu-popover${ props.className ? ` ${ props.className }` : '' }` }
                    style={ menuStyle }
                    onFocusCapture={ ( e ) => e.target.scrollIntoView( { block: 'nearest' } ) }
                    onMouseDown={ keepFocusOnPress }
                    onBlur={ ( e ) => {
                        if ( ! e.currentTarget.contains( e.relatedTarget ) && e.relatedTarget !== button.current ) {
                            close();
                        }
                    } }
                    onKeyDown={ ( e ) => {
                        const items = getItems();
                        const index = items.indexOf( document.activeElement );
                        let next = null;

                        if ( parent && 'ArrowLeft' === e.key ) {
                            e.preventDefault();
                            setSubmenuId( null );
                        } else if ( 'ArrowDown' === e.key ) {
                            next = items[ ( index + 1 ) % items.length ];
                        } else if ( 'ArrowUp' === e.key ) {
                            next = items[ ( index - 1 + items.length ) % items.length ];
                        } else if ( 'Home' === e.key ) {
                            next = items[0];
                        } else if ( 'End' === e.key ) {
                            next = items[ items.length - 1 ];
                        } else if ( 'Tab' === e.key ) {
                            close();
                            return;
                        }

                        if ( next ) {
                            e.preventDefault();
                            next.focus();
                        }
                    } }
                >
                    {
                        parent ? (
                            <React.Fragment>
                                <button type="button" role="menuitem" className="wprm-recipe-editor-row-menu-item" onClick={ () => setSubmenuId( null ) }>
                                    <span aria-hidden="true">‹ </span>{ __wprm( 'Back' ) }
                                </button>
                                { parent.submenu.map( renderItem ) }
                            </React.Fragment>
                        ) : items.map( ( item ) => (
                            item.items
                            ? (
                                0 < item.items.length
                                &&
                                <div key={ item.id } role="group" aria-label={ item.heading } className="wprm-recipe-editor-row-menu-group">
                                    <div className="wprm-recipe-editor-row-menu-heading" aria-hidden="true">{ item.heading }</div>
                                    { item.items.map( renderItem ) }
                                </div>
                            )
                            : ( ! item.submenu || item.submenu.length > 0 ) && renderItem( item )
                        ) )
                    }
                </div>
            }
        </span>
    );
};

export default RowMenu;
