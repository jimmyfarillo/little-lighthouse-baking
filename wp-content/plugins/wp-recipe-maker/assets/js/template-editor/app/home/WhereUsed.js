/**
 * Where templates are used (mockup s-used): every place and recipe type in one table, the same
 * choices as on the Settings page. Following another place is a real choice. Changes are collected
 * and go live through the same review as everywhere else. Posts that choose their own template are
 * listed, so a change that does not show on such a post is explained.
 */
import React, { useCallback, useEffect, useRef, useState } from 'react';

import Api from '../../api';
import { t, T, tn } from '../../i18n';
import { followedPlace, recipeTypeWords, resolvePlaces } from '../../schema/places';
import Dialog from '../Dialog';
import PlacesReviewDialog from '../dialogs/PlacesReviewDialog';
import Icon from '../Icon';
import { Page, PLAN_NAMES, PlanBadge, PublicationNotice } from './common';

const RECIPE_TYPES = [
	[ 'food', T( 'Food recipes' ) ],
	[ 'howto', T( 'How-to instructions' ) ],
	[ 'other', T( 'Other recipes' ) ],
];

// What each kind of place is, in a few words.
const KIND_NOTES = {
	recipe: T( 'In your posts' ),
	print: T( 'The print page' ),
	pdf: T( 'The PDF download' ),
	snippet: T( 'Above the post content' ),
	roundup: T( 'In list posts' ),
	favorites: T( 'Recipes readers saved' ),
	collection: T( 'In recipe collections' ),
	'collection-print': T( 'When a collection is printed' ),
	'admin-print': T( 'From the Manage page' ),
	archive: T( 'Category and tag pages' ),
	'post-type-archive': T( 'The recipe archive page' ),
};

// Choices that follow another place.
const FOLLOW_LABELS = {
	default_recipe_template: T( 'Follow the recipe card' ),
	default_print_template: T( 'Follow print' ),
};

/**
 * Ask before leaving while there are choices that are not live yet: within the Template Editor
 * (setLeaveGuard: the in-app links, Back, the browser's Back and Forward, a typed address) with a
 * dialog of its own, and for another WordPress page, a reload or closing the tab with the
 * browser's question. Nothing is registered while there is nothing to lose.
 *
 * @param {boolean} dirty Whether there are changes that are not published.
 * @param {Function} setLeaveGuard From the App: guard( target ) => Promise<boolean>, or null.
 * @return {object} { asking: whether to show the dialog, answer( leave ) }.
 */
export function useUnpublishedGuard( dirty, setLeaveGuard ) {
	const [ asking, setAsking ] = useState( false );
	const waiting = useRef( null );
	const answer = useCallback( ( leave ) => {
		const resolve = waiting.current;
		waiting.current = null;
		setAsking( false );
		if ( resolve ) {
			resolve( leave );
		}
	}, [] );

	useEffect( () => {
		if ( ! dirty ) {
			return undefined;
		}
		const beforeUnload = ( event ) => {
			event.preventDefault();
			event.returnValue = '';
			return '';
		};
		window.addEventListener( 'beforeunload', beforeUnload );
		if ( setLeaveGuard ) {
			setLeaveGuard( () => new Promise( ( resolve ) => {
				// Another way out while the dialog is open: the first one is off.
				if ( waiting.current ) {
					waiting.current( false );
				}
				waiting.current = resolve;
				setAsking( true );
			} ) );
		}
		return () => {
			window.removeEventListener( 'beforeunload', beforeUnload );
			if ( setLeaveGuard ) {
				setLeaveGuard( null );
			}
			// Published or undone while it asked: there is nothing left to stay for or to lose.
			answer( false );
		};
	}, [ dirty, setLeaveGuard ] );

	return { asking, answer };
}

/**
 * The screen.
 *
 * @param {object} props { overview, navigate, back, onOverviewChanged, setLeaveGuard }.
 * @return {JSX.Element} Screen.
 */
export default function WhereUsed( { overview, navigate, back, onOverviewChanged, setLeaveGuard } ) {
	const places = overview.places || [];
	const templates = overview.templates || [];
	const names = Object.fromEntries( templates.map( ( template ) => [ template.slug, template.name ] ) );
	const [ pending, setPending ] = useState( {} );
	const [ reviewing, setReviewing ] = useState( false );
	const [ published, setPublished ] = useState( null );
	const [ posts, setPosts ] = useState( null );
	const [ showPosts, setShowPosts ] = useState( false );

	useEffect( () => {
		let stopped = false;
		Api.places( { posts: 1 } ).then( ( result ) => {
			if ( ! stopped && result.ok ) {
				setPosts( { list: result.data.posts || [], partial: !! result.data.postsPartial } );
			}
		} );
		return () => {
			stopped = true;
		};
	}, [ overview ] );

	const resolved = resolvePlaces( places, pending );
	const byId = Object.fromEntries( places.map( ( place ) => [ place.id, place ] ) );
	const kinds = [];
	places.forEach( ( place ) => {
		if ( ! kinds.includes( place.kind ) ) {
			kinds.push( place.kind );
		}
	} );
	const changes = Object.keys( pending );
	const leaving = useUnpublishedGuard( changes.length > 0, setLeaveGuard );

	const choose = ( place, value ) => {
		const next = { ...pending };
		if ( value === place.value ) {
			delete next[ place.id ];
		} else {
			next[ place.id ] = value;
		}
		setPending( next );
	};

	const cell = ( place ) => {
		if ( ! place ) {
			return <span className="wprm-te-muted"><Icon name="link" size={ 14 } /> { t( 'Same for every type' ) }</span>;
		}
		const value = Object.prototype.hasOwnProperty.call( pending, place.id ) ? pending[ place.id ] : place.value;
		const label = t( '%place%, %type%', { place: place.label, type: recipeTypeWords( place.recipeType ) } );
		if ( ! place.available ) {
			return (
				<span className="wprm-te-muted">
					{ names[ place.template ] || place.template || t( 'Nothing' ) }
					{ ' ' }<PlanBadge plan={ place.plan } />
				</span>
			);
		}
		const options = [];
		( place.options || [] ).forEach( ( option ) => {
			if ( FOLLOW_LABELS[ option ] ) {
				options.push( [ option, t( FOLLOW_LABELS[ option ] ) ] );
			}
		} );
		templates
			.filter( ( template ) => template.type === place.templateType && ( template.available || template.slug === value ) )
			.forEach( ( template ) => options.push( [ template.slug, template.name ] ) );
		if ( value && ! options.some( ( [ id ] ) => id === value ) ) {
			options.push( [ value, names[ value ] || t( 'Not found (%value%)', { value } ) ] );
		}
		const follows = followedPlace( place, value );
		const changed = Object.prototype.hasOwnProperty.call( pending, place.id );
		return (
			<div className={ `wprm-te-used-cell${ changed ? ' is-changed' : '' }` }>
				<select className="wprm-te-select" aria-label={ label } value={ value || '' } onChange={ ( event ) => choose( place, event.target.value ) }>
					{ options.map( ( [ id, name ] ) => <option key={ id } value={ id }>{ name }</option> ) }
				</select>
				{ follows && (
					<span className="wprm-te-used-follows"><Icon name="link" size={ 12 } /> { names[ resolved[ place.id ] ] || resolved[ place.id ] || t( 'Nothing' ) }</span>
				) }
				{ ! place.shownInSettings && <span className="wprm-te-used-off">{ t( 'Not in use: switched off in Settings' ) }</span> }
				{ place.languages && Object.keys( place.languages ).length > 0 && (
					<span className="wprm-te-used-off">{ tn( Object.keys( place.languages ).length, 'Has its own choice in %count% language', 'Has its own choice in %count% languages' ) }</span>
				) }
			</div>
		);
	};

	const postList = posts ? posts.list : [];

	return (
		<Page
			className="wprm-te-where-used"
			title={ t( 'Where templates are used' ) }
			subtitle={ t( 'The same choices as in Settings, in one place' ) }
			back={ { label: back.label, onClick: back.go } }
			actions={ <a href="#/templates" onClick={ ( event ) => { event.preventDefault(); navigate( { name: 'templates', kind: 'all' } ); } }>{ t( 'Templates' ) }</a> }
		>
			{ published && (
				<PublicationNotice
					publication={ published }
					message={ t( 'Published. Readers now see the new choices.' ) }
					onUndone={ () => onOverviewChanged() }
					onDismiss={ () => setPublished( null ) }
				/>
			) }
			<div className="wprm-te-used-table-wrap">
				<table className="wprm-te-used-table">
					<thead>
						<tr>
							<th scope="col">{ t( 'Place' ) }</th>
							{ RECIPE_TYPES.map( ( [ type, label ] ) => <th key={ type } scope="col">{ t( label ) }</th> ) }
						</tr>
					</thead>
					<tbody>
						{ kinds.map( ( kind ) => {
							const first = byId[ `${ kind }:food` ] || places.find( ( place ) => place.kind === kind );
							const plan = first.plan && 'free' !== first.plan ? t( PLAN_NAMES[ first.plan ] || first.plan ) : '';
							return (
								<tr key={ kind }>
									<th scope="row">
										<strong>{ first.label }</strong>
										<span>{ [ KIND_NOTES[ kind ] ? t( KIND_NOTES[ kind ] ) : '', plan ].filter( Boolean ).join( ' · ' ) }</span>
									</th>
									{ RECIPE_TYPES.map( ( [ type ] ) => <td key={ type }>{ cell( byId[ `${ kind }:${ type }` ] ) }</td> ) }
								</tr>
							);
						} ) }
					</tbody>
				</table>
			</div>
			<div className="wprm-te-used-posts">
				<Icon name="help" />
				<span>
					{ null === posts && t( 'Looking for posts that choose their own template…' ) }
					{ posts && ! postList.length && t( 'No post chooses its own template, so the choices above are used everywhere.' ) }
					{ posts && postList.length > 0 && (
						<>
							<strong>{ tn( postList.length, '%count% post chooses its own template', '%count% posts choose their own template' ) }{ posts.partial ? '+' : '' }</strong>
							{ ' ' }{ t( 'and ignores the choices above there.' ) }
						</>
					) }
				</span>
				{ postList.length > 0 && (
					<button type="button" className="button-link" aria-expanded={ showPosts } onClick={ () => setShowPosts( ! showPosts ) }>
						{ showPosts ? t( 'Hide these posts' ) : t( 'Show these posts' ) }
					</button>
				) }
			</div>
			{ showPosts && (
				<ul className="wprm-te-used-post-list">
					{ postList.map( ( post ) => (
						<li key={ post.id }>
							<a href={ `post.php?post=${ post.id }&action=edit` }>{ post.title || t( '(no title)' ) }</a>
							<span className="wprm-te-muted">{ post.templates.map( ( slug ) => names[ slug ] || slug ).join( ', ' ) }</span>
						</li>
					) ) }
				</ul>
			) }
			{ changes.length > 0 && (
				<div className="wprm-te-used-bar" role="region" aria-label={ t( 'Changes' ) }>
					<span>{ tn( changes.length, '%count% change, not live yet', '%count% changes, not live yet' ) }</span>
					<span className="wprm-te-push" />
					<button type="button" className="button" onClick={ () => setPending( {} ) }>{ t( 'Undo these changes' ) }</button>
					<button type="button" className="button button-primary" onClick={ () => setReviewing( true ) }>{ t( 'Review changes' ) }</button>
				</div>
			) }
			{ leaving.asking && (
				<Dialog
					title={ t( 'Leave without publishing?' ) }
					role="alertdialog"
					size="small"
					describedBy="wprm-te-used-leave"
					onClose={ () => leaving.answer( false ) }
					actions={ (
						<>
							<button type="button" className="button button-primary" onClick={ () => leaving.answer( false ) }>{ t( 'Stay on this page' ) }</button>
							<button type="button" className="button wprm-te-danger" onClick={ () => leaving.answer( true ) }>{ t( 'Leave without publishing' ) }</button>
						</>
					) }
				>
					<p id="wprm-te-used-leave">{ tn( changes.length, '%count% change is not live yet. It is lost when you leave.', '%count% changes are not live yet. They are lost when you leave.' ) }</p>
				</Dialog>
			) }
			{ reviewing && (
				<PlacesReviewDialog
					title={ t( 'Review where templates are used' ) }
					places={ pending }
					names={ names }
					allPlaces={ places }
					description={ t( 'Changed where templates are used' ) }
					onClose={ () => setReviewing( false ) }
					onPublished={ ( data ) => {
						setReviewing( false );
						setPending( {} );
						setPublished( data.publication );
						onOverviewChanged();
					} }
				/>
			) }
		</Page>
	);
}
