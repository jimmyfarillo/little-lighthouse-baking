/**
 * Extend Customizer Panel
 *
 * @package Astra
 */

( function( $ ) {
  var api = wp.customize;

  api.bind( 'pane-contents-reflowed', function() {
    // Reflow sections
    var sections = [];

    api.section.each( function( section ) {
      if (
        'ast_section' !== section.params.type ||
        'undefined' === typeof section.params.section
      ) {
        return;
      }

      sections.push( section );
    });

    sections.sort( api.utils.prioritySort ).reverse();

    $.each( sections, function( i, section ) {
      var parentContainer = $( '#sub-accordion-section-' + section.params.section );

      parentContainer.children( '.section-meta' ).after( section.headContainer );
    });

    // Reflow panels
    var panels = [];

    api.panel.each( function( panel ) {
      if (
        'ast_panel' !== panel.params.type ||
        'undefined' === typeof panel.params.panel
      ) {
        return;
      }

      panels.push( panel );
    });

    panels.sort( api.utils.prioritySort ).reverse();

    $.each( panels, function( i, panel ) {
      var parentContainer = $( '#sub-accordion-panel-' + panel.params.panel );

      parentContainer.children( '.panel-meta' ).after( panel.headContainer );
    });
  });

  // Extend Panel
  var _panelEmbed = wp.customize.Panel.prototype.embed;
  var _panelIsContextuallyActive = wp.customize.Panel.prototype.isContextuallyActive;
  var _panelAttachEvents = wp.customize.Panel.prototype.attachEvents;

  wp.customize.Panel = wp.customize.Panel.extend({
    attachEvents: function() {
      if (
        'ast_panel' !== this.params.type ||
        'undefined' === typeof this.params.panel
      ) {
        _panelAttachEvents.call( this );
        return;
      }

      _panelAttachEvents.call( this );

      var panel = this;

      panel.expanded.bind( function( expanded ) {
        var parent = api.panel( panel.params.panel );

        // params.panel can name a panel that was never registered.
        if ( ! parent ) {
          return;
        }

        if ( expanded ) {
          parent.contentContainer.addClass( 'current-panel-parent' );
        } else {
          parent.contentContainer.removeClass( 'current-panel-parent' );
        }
      });

      panel.container.find( '.customize-panel-back' )
        .off( 'click keydown' )
        .on( 'click keydown', function( event ) {
          if ( api.utils.isKeydownButNotEnterEvent( event ) ) {
            return;
          }

          event.preventDefault(); // Keep this AFTER the key filter above

          if ( panel.expanded() ) {
            var parent = api.panel( panel.params.panel );

            // Without a registered parent there is nothing to go back to, so close the panel as core does.
            if ( parent ) {
              parent.expand();
            } else {
              panel.collapse();
            }
          }
        });
    },
    embed: function() {
      if (
        'ast_panel' !== this.params.type ||
        'undefined' === typeof this.params.panel
      ) {
        _panelEmbed.call( this );
        return;
      }

      _panelEmbed.call( this );

      var panel = this;
      var parentContainer = $( '#sub-accordion-panel-' + this.params.panel );

      parentContainer.append( panel.headContainer );
    },
    isContextuallyActive: function() {
      if (
        'ast_panel' !== this.params.type
      ) {
        return _panelIsContextuallyActive.call( this );
      }

      var panel = this;
      var children = this._children( 'panel', 'section' );

      api.panel.each( function( child ) {
        if ( ! child.params.panel ) {
          return;
        }

        if ( child.params.panel !== panel.id ) {
          return;
        }

        children.push( child );
      });

      children.sort( api.utils.prioritySort );

      var activeCount = 0;

      _( children ).each( function ( child ) {
        if ( child.active() && child.isContextuallyActive() ) {
          activeCount += 1;
        }
      });

      return ( activeCount !== 0 );
    }
  });


  // Cache Section.controls(). Core's Container._children() rescans every registered control
  // and sorts the result, and reflowPaneContents() reads it several times per pass: once per
  // section when sorting controls, then again through the panel and section active re-triggers.
  const _sectionControls = wp.customize.Section.prototype.controls;

  // A Map rather than an object literal: a section id colliding with an Object.prototype
  // member (`__proto__`, `constructor`, `toString`) would otherwise match an inherited
  // value and throw straight out of controls().
  const _controlsCache = new Map();

  const _invalidateControlsCache = function() {
    _controlsCache.clear();
  };

  wp.customize.Section.prototype.controls = function() {
    if ( ! _controlsCache.has( this.id ) ) {
      _controlsCache.set( this.id, _sectionControls.call( this ) );
    }

    // Hand back a copy: callers sort and splice what they get, and core's own _children()
    // returns a fresh array every time.
    return _controlsCache.get( this.id ).slice();
  };

  // _children() reads control.section() and sorts on control.priority(), so changing either
  // invalidates the cache exactly as much as adding or removing a control does. Watching the
  // values themselves covers every writer, including code that reassigns section() directly.
  const _watchControl = function( control, bind ) {
    const method = bind ? 'bind' : 'unbind';

    if ( control && control.section && control.section[ method ] ) {
      control.section[ method ]( _invalidateControlsCache );
    }

    if ( control && control.priority && control.priority[ method ] ) {
      control.priority[ method ]( _invalidateControlsCache );
    }
  };

  wp.customize.bind( 'ready', function() {
    // Sections are constructed before any control is registered, and Container.initialize
    // calls active.set() -> isContextuallyActive() -> controls(), so every section has already
    // cached an empty array by now. Drop that before core's reflow on this same event reads it.
    _invalidateControlsCache();

    wp.customize.control.each( function( control ) {
      _watchControl( control, true );
    } );

    wp.customize.control.bind( 'add', function( control ) {
      _invalidateControlsCache();
      _watchControl( control, true );
    } );

    wp.customize.control.bind( 'remove', function( control ) {
      _invalidateControlsCache();
      _watchControl( control, false );
    } );

    wp.customize.control.bind( 'change', _invalidateControlsCache );
  } );

  // Extend Section
  var _sectionEmbed = wp.customize.Section.prototype.embed;
  var _sectionIsContextuallyActive = wp.customize.Section.prototype.isContextuallyActive;
  var _sectionAttachEvents = wp.customize.Section.prototype.attachEvents;

  wp.customize.Section = wp.customize.Section.extend({
    attachEvents: function() {
      if (
        'ast_section' !== this.params.type ||
        'undefined' === typeof this.params.section
      ) {
        _sectionAttachEvents.call( this );
        return;
      }

      _sectionAttachEvents.call( this );

      var section = this;

      section.expanded.bind( function( expanded ) {
        var parent = api.section( section.params.section );

        // params.section can name a section that was never registered, and reading
        // contentContainer off undefined breaks the whole expand handler.
        if ( ! parent ) {
          return;
        }

        if ( expanded ) {
          parent.contentContainer.addClass( 'current-section-parent' );
        } else {
          parent.contentContainer.removeClass( 'current-section-parent' );
        }
      });

      section.container.find( '.customize-section-back' )
        .off( 'click keydown' )
        .on( 'click keydown', function( event ) {
          if ( api.utils.isKeydownButNotEnterEvent( event ) ) {
            return;
          }

          event.preventDefault(); // Keep this AFTER the key filter above

          if ( section.expanded() ) {
            var parent = api.section( section.params.section );

            // Without a registered parent there is nothing to go back to, so close the section as core does.
            if ( parent ) {
              parent.expand();
            } else {
              section.collapse();
            }
          }
        });
    },
    embed: function() {
      if (
        'ast_section' !== this.params.type ||
        'undefined' === typeof this.params.section
      ) {
        _sectionEmbed.call( this );
        return;
      }

      _sectionEmbed.call( this );

      var section = this;
      var parentContainer = $( '#sub-accordion-section-' + this.params.section );

      parentContainer.append( section.headContainer );
    },
    isContextuallyActive: function() {
      if (
        'ast_section' !== this.params.type
      ) {
        return _sectionIsContextuallyActive.call( this );
      }

      var section = this;

      // controls() rather than _children() so this path shares the memo; it already hands
      // back a copy, which is what lets the child sections below be pushed onto it.
      var children = this.controls();

      api.section.each( function( child ) {
        if ( ! child.params.section ) {
          return;
        }

        if ( child.params.section !== section.id ) {
          return;
        }
        children.push( child );
      });

      children.sort( api.utils.prioritySort );

      var activeCount = 0;

      _( children ).each( function ( child ) {
        if ( 'undefined' !== typeof child.isContextuallyActive ) {
          if ( child.active() && child.isContextuallyActive() ) {
            activeCount += 1;
          }
        } else {
          if ( child.active() ) {
            activeCount += 1;
          }
        }
      });

      return ( activeCount !== 0 );
    }
  });

  // A section collapse refocuses its title; if that pane is still sliding away, the sidebar scrolls sideways and the open pane renders blank.
  api.bind( 'ready', function() {
    $( '#customize-controls .wp-full-overlay-sidebar-content' ).on( 'scroll', function() {
      var expanded = api.state( 'expandedSection' ).get() || api.state( 'expandedPanel' ).get();
      if ( ! this.scrollLeft ) {
        return;
      }
      this.scrollLeft = 0;
      if ( expanded && ! $.contains( expanded.contentContainer[0], document.activeElement ) ) {
        expanded.contentContainer.find( '.customize-section-back, .customize-panel-back' ).first().trigger( 'focus' );
      }
    });
  });
})( jQuery );