import About from './components/About.jsx'
import Footer from './components/Footer.jsx'
import Header from './components/Header.jsx'
import Hero from './components/Hero.jsx'
import Organizers from './components/Organizers.jsx'
import Partners from './components/Partners.jsx'
import Programme from './components/Programme.jsx'
import Registration from './components/Registration.jsx'
import Speakers from './components/Speakers.jsx'
import ThermalLab from './components/ThermalLab.jsx'
import Topics from './components/Topics.jsx'
import { useReveal } from './hooks/useReveal.js'

function App() {
    useReveal()

    return (
        <div className="app">
            <a className="skip-link" href="#about">
                Skip to content
            </a>
            <Header />
            <main>
                <Hero />
                <Partners />
                <About />
                <Topics />
                <ThermalLab />
                <Organizers />
                <Speakers />
                <Programme />
                <Registration />
            </main>
            <Footer />
        </div>
    )
}

export default App
