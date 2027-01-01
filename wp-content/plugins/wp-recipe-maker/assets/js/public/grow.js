window.WPRecipeMaker = window.WPRecipeMaker || {};

// Grow bookmarks the current post, even when it contains several recipe cards.
const selector = '.wprm-recipe-grow-container:not([data-preview])';
let initialized = false;
let available = false;
let canSave = false;
let saved = false;
let pending = false;

// Grow exposes addBookmark even when it can't store bookmarks. Its regional
// flag is undocumented, so preserve existing behavior if neither signal exists.
function watchGrowConsent() {
	const privacy = window.GrowInitializationData && window.GrowInitializationData.privacyData;
	const required = privacy && privacy.gdprApplies === true;
	canSave = ! required;

	function onConsent( data, success ) {
		if ( ! success || ! data || ( data.eventStatus !== 'tcloaded' && data.eventStatus !== 'useractioncomplete' ) ) {
			return;
		}

		// Match Grow's TCF check. Partial consent is insufficient for bookmarks.
		const consents = data.purpose && data.purpose.consents;
		const purposes = consents && typeof consents === 'object' ? Object.keys( consents ) : [];
		const needsConsent = required || data.gdprApplies === true || ( data.gdprApplies !== false && purposes.length > 0 );
		const allowed = ! needsConsent || ( purposes.length > 0 && purposes.every( id => consents[ id ] === true ) );
		if ( allowed !== canSave ) {
			canSave = allowed;
			render();
		}
	}

	// A consent manager can start after Grow. Like Grow, wait up to five
	// seconds for its API, then keep the listener for subsequent decisions.
	function listen( retries ) {
		if ( typeof window.__tcfapi === 'function' ) {
			try {
				window.__tcfapi( 'addEventListener', 2, onConsent );
				return;
			} catch ( error ) {
				// An incompatible or partially initialized banner can throw.
			}
		}
		if ( required && retries > 0 ) {
			setTimeout( () => listen( retries - 1 ), 500 );
		}
	}
	listen( 10 );
}

function render() {
	for ( const container of document.querySelectorAll( selector ) ) {
		if ( ! canSave ) {
			container.style.display = 'none';
			continue;
		}
		const save = container.querySelector( '.wprm-recipe-grow-not-saved' );
		const done = container.querySelector( '.wprm-recipe-grow-saved' );
		const view = container.querySelector( '.wprm-recipe-grow-view' );
		if ( ! save || ! done ) {
			continue;
		}

		const focused = container.contains( document.activeElement );
		save.style.display = saved ? 'none' : '';
		done.style.display = saved ? '' : 'none';
		if ( view ) {
			view.style.display = saved ? '' : 'none';
		}
		const status = container.querySelector( '.wprm-recipe-grow-status' );
		if ( saved && status ) {
			status.textContent = '';
		}
		container.style.visibility = '';
		container.style.display = '';
		if ( focused ) {
			( saved ? view || done : save ).focus( { preventScroll: true } );
		}
	}
}

function connect() {
	const grow = window.growMe;
	if ( available || ! grow || typeof grow.addBookmark !== 'function' ) {
		return;
	}

	available = true;
	if ( typeof grow.getIsBookmarked === 'function' ) {
		saved = grow.getIsBookmarked() === true;
	}
	watchGrowConsent();
	render();
	if ( typeof grow.on === 'function' ) {
		grow.on( 'isBookmarkedChanged', ( { isBookmarked } ) => {
			// Grow can emit true at the start of our request, before it succeeds.
			if ( ! pending && typeof isBookmarked === 'boolean' ) {
				saved = isBookmarked;
				render();
			}
		} );
	}
}

function init() {
	if ( ! document.querySelector( selector ) ) {
		return;
	}
	if ( available ) {
		render();
		return;
	}
	if ( initialized ) {
		return;
	}
	initialized = true;

	// Use Grow's ready queue. Never queue a reader's click for later execution.
	if ( ! window.growMe ) {
		window.growMe = ( callback ) => window.growMe._.push( callback );
		window.growMe._ = [];
	}
	if ( typeof window.growMe.addBookmark === 'function' ) {
		connect();
	} else if ( typeof window.growMe === 'function' ) {
		window.growMe( connect );
	}
	if ( ! available ) {
		// Release the reserved space if Grow is blocked. A delayed callback can still restore it.
		setTimeout( () => {
			if ( ! available ) {
				for ( const container of document.querySelectorAll( selector ) ) {
					container.style.display = 'none';
				}
			}
		}, 5000 );
	}
}

async function savePost( container, button ) {
	if ( saved || pending ) {
		return;
	}
	const status = container.querySelector( '.wprm-recipe-grow-status' );
	const grow = window.growMe;
	if ( ! grow || typeof grow.addBookmark !== 'function' ) {
		if ( status ) {
			status.textContent = ' ' + container.dataset.unavailable;
		}
		return;
	}

	pending = true;
	const content = Array.from( button.childNodes );
	button.setAttribute( 'aria-busy', 'true' );
	button.setAttribute( 'aria-disabled', 'true' );
	if ( container.dataset.saving ) {
		button.textContent = container.dataset.saving;
	}
	if ( status ) {
		status.textContent = '';
	}

	let timer;
	let cancelled = false;
	try {
		const response = await Promise.race( [
			grow.addBookmark( { source: 'wprm_save_btn', tooltipReferenceElement: container } ),
			new Promise( resolve => { timer = setTimeout( () => resolve( null ), 10000 ); } ),
		] );
		// Guest saves return a page ID. Grow can also resolve with {} without saving (e.g. consent).
		saved = !! ( response && ( response.pageId || response.bookmarkId ) );
	} catch ( error ) {
		cancelled = !! error && ( error.name === 'AbortError' || /cancell?ed/i.test( error.message || error ) );
	} finally {
		clearTimeout( timer );
		pending = false;
		button.textContent = '';
		content.forEach( node => button.appendChild( node ) );
		button.removeAttribute( 'aria-busy' );
		button.removeAttribute( 'aria-disabled' );
	}

	if ( saved ) {
		render();
	} else if ( ! cancelled && status ) {
		status.textContent = ' ' + container.dataset.error;
	}
}

document.addEventListener( 'click', ( event ) => {
	const button = event.target.closest && event.target.closest( '.wprm-recipe-grow, .wprm-recipe-grow-view' );
	if ( ! button ) {
		return;
	}
	const container = button.closest( selector );
	if ( ! container ) {
		return;
	}
	if ( ! canSave ) {
		event.preventDefault();
		return;
	}

	if ( button.classList.contains( 'wprm-recipe-grow-not-saved' ) ) {
		event.preventDefault();
		savePost( container, button );
	} else if ( button.hasAttribute( 'href' ) && window.growMe && typeof window.growMe.openWidget === 'function' ) {
		// Keep guest bookmarks on this site. The link is a fallback for older Grow versions.
		try {
			window.growMe.openWidget( { widgetReferenceElement: button } );
			event.preventDefault();
		} catch ( error ) {
			// Leave the regular bookmarks link available if the widget fails to open.
		}
	}
} );

document.addEventListener( 'keydown', ( event ) => {
	if ( event.key === ' ' && event.target.matches && event.target.matches( '.wprm-recipe-grow-not-saved[role="button"]' ) ) {
		event.preventDefault();
		event.target.click();
	}
} );

window.WPRecipeMaker.grow = { init };
if ( document.readyState === 'loading' ) {
	document.addEventListener( 'DOMContentLoaded', init );
} else {
	init();
}
const loader = window.WPRecipeMaker.publicLoader;
if ( loader && loader.registerDetector ) {
	loader.registerDetector( root => {
		if ( loader.has( selector, root ) ) {
			init();
		}
	} );
} else {
	document.addEventListener( 'wprmRecipeInit', init );
}
