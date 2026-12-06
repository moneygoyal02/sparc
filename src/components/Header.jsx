import { useEffect, useState } from 'react'
import { host, workshop } from '../data/workshop.js'
import { useActiveSection } from '../hooks/useActiveSection.js'
import Arrow from './Arrow.jsx'

const links = [
    { id: 'about', label: 'About' },
    { id: 'details', label: 'Topics' },
    { id: 'lab', label: 'Lab' },
    { id: 'organizers', label: 'Organizers' },
    { id: 'speakers', label: 'Speakers' },
    { id: 'program', label: 'Programme' }
]

const sectionIds = [...links.map((link) => link.id), 'registration']

function Header() {
    const [scrolled, setScrolled] = useState(false)
    const [menuOpen, setMenuOpen] = useState(false)
    const active = useActiveSection(sectionIds)

    useEffect(() => {
        const update = () => setScrolled(window.scrollY > 8)
        update()
        window.addEventListener('scroll', update, { passive: true })
        return () => window.removeEventListener('scroll', update)
    }, [])

    useEffect(() => {
        if (!menuOpen) return undefined
        const closeOnEscape = (event) => {
            if (event.key === 'Escape') setMenuOpen(false)
        }
        window.addEventListener('keydown', closeOnEscape)
        return () => window.removeEventListener('keydown', closeOnEscape)
    }, [menuOpen])

    const closeMenu = () => setMenuOpen(false)

    return (
        <header
            className={`site-header ${scrolled ? 'is-scrolled' : ''} ${menuOpen ? 'is-open' : ''}`}
        >
            <div className="container site-header-bar">
                <a className="brand" href="#home" onClick={closeMenu}>
                    <img src={host.logo} alt="" width="32" height="35" />
                    <span className="brand-name">{workshop.name}</span>
                    <span className="brand-date">{workshop.datesShort}</span>
                </a>

                <nav
                    className="site-nav"
                    id="site-nav"
                    aria-label="Sections of this page"
                >
                    <ul>
                        {links.map((link) => (
                            <li key={link.id}>
                                <a
                                    href={`#${link.id}`}
                                    className={
                                        active === link.id ? 'is-active' : ''
                                    }
                                    aria-current={
                                        active === link.id ? 'true' : undefined
                                    }
                                    onClick={closeMenu}
                                >
                                    {link.label}
                                </a>
                            </li>
                        ))}
                    </ul>
                    <a
                        className="button button-small"
                        href="#registration"
                        onClick={closeMenu}
                    >
                        Register
                        <Arrow />
                    </a>
                </nav>

                <button
                    className="menu-button"
                    type="button"
                    aria-expanded={menuOpen}
                    aria-controls="site-nav"
                    onClick={() => setMenuOpen((open) => !open)}
                >
                    <span className="visually-hidden">
                        {menuOpen ? 'Close menu' : 'Open menu'}
                    </span>
                    <span className="menu-button-lines" aria-hidden="true" />
                </button>
            </div>
        </header>
    )
}

export default Header
