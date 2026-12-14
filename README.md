# Qubit Studio

**From Mathematics to Quantum Circuits.**

**Quantum Learn-a-Thon | Track 07 – Qubits and Quantum Circuits Generation**

Qubit Studio is a browser-first learning workspace for connecting quantum mathematics, states, circuits, and measurement.

It brings together an interactive Circuit Composer and Quantum Lab, a classical state-vector simulator, quantum state visualization, circuit compilation, and educational modules for foundations, entanglement, tutorials, and challenges.

The platform helps learners move beyond theoretical explanations by constructing quantum circuits, applying quantum gates, observing state transformations, and exploring measurement outcomes through interactive experiments.

**Important:** Qubit Studio is educational software. Its simulator performs classical state-vector calculations and does not execute circuits on physical quantum hardware.

---

## Project Links

| Resource | Link |
|---|---|
| Live Project Website | [Open Qubit Studio](https://qubit-studiopirates-sooty.vercel.app/overview) |
| Interactive Quantum Lab | [Explore Quantum Lab](https://qubit-studiopirates-sooty.vercel.app/quantum-lab) |
| GitHub Repository | [View Source Code](https://github.com/thebestproha/Quantum_cryptic_pirates) |
| YouTube Demonstration | [https://www.youtube.com/watch?v=-my_IeBb8ys] |
| Hackathon | Quantum Learn-a-Thon |
| Selected Track | Track 07 – Qubits and Quantum Circuits Generation |

---

## Demo Video

Watch Qubit Studio in action:

**YouTube Demo:** [YT](https://www.youtube.com/watch?v=-my_IeBb8ys)

The demonstration showcases the platform's interactive quantum learning environment, including circuit construction, simulation, Bloch Sphere visualization, entanglement experiments, compilation, foundations, tutorials, and challenges.

---

## Key Features

### 1. Interactive Quantum Circuit Composer

Construct and experiment with quantum circuits through an interactive interface.

- Create circuits using fundamental quantum gates.
- Apply Hadamard (H), Pauli-X (X), Pauli-Y (Y), Pauli-Z (Z), CNOT, RX, RY, and RZ operations.
- Arrange operations across qubits and circuit steps.
- Experiment with different gate sequences and circuit configurations.
- Explore how quantum operations transform quantum states.

### 2. Classical State-Vector Simulator

Qubit Studio includes a classical state-vector simulator for educational quantum circuit execution.

- Simulate quantum gate operations.
- Observe quantum state evolution.
- Inspect state-vector representations.
- Perform computational-basis measurements.
- Explore measurement outcomes and probabilities.
- Understand the mathematical behavior of quantum circuits.

**Simulator specifications:**

- Supports registers of up to 16 qubits.
- Models ideal quantum gate operations.
- Supports computational-basis measurement.
- Does not model device noise or hardware constraints.
- Uses classical computation rather than physical quantum hardware.

State-vector storage grows exponentially with the number of qubits, making the simulator suitable for small educational circuits.

### 3. Bloch Sphere Visualization

Explore single-qubit quantum states through visual representation.

- Visualize qubit states on the Bloch sphere.
- Understand quantum state transformations.
- Explore the relationship between quantum gates and rotations.
- Develop intuition about superposition and quantum states.

The visualization uses the existing canvas-based implementation.

### 4. Quantum Circuit Compilation

Explore quantum circuit compilation through the canonical ZYZ decomposition of single-qubit unitary operations.

- Examine single-qubit unitary transformations.
- Understand ZYZ decomposition.
- Explore how complex operations can be represented using simpler rotations.
- Learn about the mathematical foundations of circuit compilation.

### 5. Entanglement Experiments

Experiment with fundamental multi-qubit quantum phenomena.

- Explore Bell-state generation.
- Investigate multi-qubit quantum states.
- Understand entanglement and quantum correlations.
- Follow interactive demonstrations of quantum relationships.

### 6. Quantum Foundations

Learn the fundamental concepts behind quantum computing, including qubits, quantum states, gates, and quantum operations.

### 7. Interactive Tutorials

Follow guided learning experiences to understand quantum computing concepts and circuit construction.

### 8. Quantum Challenges

Test your understanding through practical quantum computing challenges and interactive exercises.

---

## How Users Explore Qubit Studio

A typical learning workflow:

1. Explore fundamental quantum computing concepts.
2. Open the Quantum Lab.
3. Construct a quantum circuit using available gates.
4. Arrange and modify gate sequences.
5. Execute the circuit using the classical state-vector simulator.
6. Examine state-vector representations and measurement outcomes.
7. Visualize qubit transformations using the Bloch Sphere.
8. Explore Bell states and entanglement.
9. Investigate quantum circuit compilation and ZYZ decomposition.
10. Strengthen understanding through tutorials and challenges.

This workflow connects mathematical understanding with practical experimentation.

---

## Technical Architecture

Qubit Studio follows a browser-first application architecture.

Its main areas include:

**Application and Navigation**
- Application shell and page navigation.
- Shared interface components.
- Interactive workspaces.

**Quantum Computing Engine**
- Quantum gate operations.
- State-vector representation.
- Circuit execution and measurement.
- Quantum state calculations.

**Interactive Modules**
- Circuit Builder.
- Quantum Lab.
- Bloch Sphere.
- Quantum Circuit Compiler.
- Entanglement Experiments.

**Learning Modules**
- Quantum Foundations.
- Tutorials.
- Challenges.

The application uses shared simulator results and quantum-state representations to connect circuit execution with visualization and learning modules.

For additional details, see the architecture documentation in the `docs/` directory.

---

## Technology Stack

- **React** – Component-based browser application.
- **TypeScript** – Typed application and simulation logic.
- **Vite** – Development server and production build tooling.
- **Tailwind CSS v4** – Utility-first styling through the Vite plugin.
- **React Router** – Route navigation.
- **Lucide React** – Interface icons.
- **Anime.js** – Included for future advanced presentation animation.
- **CSS Custom Properties** – Application-wide visual tokens.
- **HTML5 Canvas** – Bloch Sphere visualization.

### Dependency and Design Decisions

The project uses local accessible UI primitives instead of installing shadcn/ui because the application requires a relatively small, project-specific component set.

React state is used for the application's cross-feature quantum-state lifecycle without introducing a separate state-management dependency.

The following libraries remain deferred:

- Three.js
- React Three Fiber
- Drei
- Recharts
- KaTeX
- Additional state-management libraries

Bloch Sphere visualization uses the existing canvas implementation, and circuit probabilities are rendered using shared simulator results.

Development-only sample states, circuits, and measurement data are explicitly tagged in:

`src/dev/quantum-fixtures.ts`

These fixtures are not the simulator and are rejected from production imports.

---

## Simulator Scope and Limitations

The simulator is designed for small educational quantum circuits.

**Supported gates:**
- H
- X
- Y
- Z
- CNOT
- RX
- RY
- RZ

**Supported capabilities:**
- Registers of up to 16 qubits.
- Ideal gate operations.
- Computational-basis measurement.
- Classical state-vector simulation.

**Current limitations:**
- No execution on physical quantum hardware.
- No device-noise simulation.
- No hardware-specific constraints.
- Exponential state-vector memory requirements as qubit count increases.

These limitations are important when interpreting simulation results and comparing them with real quantum devices.

---

## Getting Started

### Requirements

- Node.js `^22.12.0` or `^24.0.0`
- npm

The supported Node.js range is also declared in `package.json`.

### Installation

Clone the repository:

```bash
git clone https://github.com/thebestproha/Quantum_cryptic_pirates.git
```

Navigate into the project:

```bash
cd Quantum_cryptic_pirates
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL displayed in your terminal.

---

## Development Checks

Run the following commands to validate the project:

**Type checking**

```bash
npm run typecheck
```

**Linting**

```bash
npm run lint
```

**Formatting verification**

```bash
npm run format:check
```

**Tests**

```bash
npm test
```

**Production build**

```bash
npm run build
```

---

## Project Documentation

Additional technical documentation is maintained in the `docs/` directory.

| Document | Purpose |
|---|---|
| [Architecture](./docs/ARCHITECTURE.md) | Application architecture |
| [Design System](./docs/DESIGN_SYSTEM.md) | Visual and component conventions |
| [Team Workflow](./docs/TEAM_WORKFLOW.md) | Team development workflow |
| [Module Contracts](./docs/MODULE_CONTRACTS.md) | Module interfaces and responsibilities |
| [Shared Team Contracts](./docs/TEAM_CONTRACTS.md) | Shared implementation contracts |
| [File Ownership](./docs/FILE_OWNERSHIP.md) | File ownership conventions |
| [Integration Guide](./docs/INTEGRATION_GUIDE.md) | Integration instructions |
| [Quantum Conventions](./docs/QUANTUM_CONVENTIONS.md) | Quantum computing conventions |
| [Hackathon Demo Guide](./docs/DEMO_GUIDE.md) | Demonstration guidance |
| [Foundation Audit](./docs/FOUNDATION_AUDIT.md) | Historical foundation audit |

---

## Innovation and Impact

Qubit Studio integrates quantum circuit generation, classical simulation, state visualization, compilation, entanglement experiments, and guided education into one browser-based environment.

Its central contribution is connecting quantum mathematical concepts with hands-on experimentation.

Users can progress from understanding qubits and gates to constructing circuits, executing simulations, exploring quantum states, and investigating more advanced concepts such as entanglement and unitary decomposition.

The platform aims to reduce the learning barrier for students and beginners while providing a practical environment for exploring fundamental quantum computing principles.

---

## Alignment with Quantum Learn-a-Thon – Track 07

**Selected Track: Qubits and Quantum Circuits Generation**

Qubit Studio addresses this track through:

- Interactive quantum circuit construction.
- Fundamental quantum gate operations.
- Classical state-vector simulation.
- Quantum measurement and state exploration.
- Bloch Sphere visualization.
- Multi-qubit and entanglement experiments.
- Quantum circuit compilation and ZYZ decomposition.

The project demonstrates an integrated educational software environment for generating, simulating, visualizing, and understanding quantum circuits.

---

## Project Report and Submission Materials

The repository's submission documentation is available in:

`hackathon-submission-report/`

- `Qubit_Studio_Project_Report.pdf`
- `Qubit_Studio_Project_Report.md`
- `Qubit_Studio_Architecture.png`
- `Qubit_Studio_Workflow.png`

---

## Future Scope

Potential future improvements include:

- Integration with quantum computing cloud platforms.
- Exploration of noisy quantum simulation.
- Additional quantum gates and circuit operations.
- More advanced circuit optimization techniques.
- Expanded quantum algorithm demonstrations.
- Additional guided learning experiences.

These are possible future enhancements and are not claims of currently implemented functionality.

---

## Hackathon Information

**Project:** Qubit Studio

**Event:** Quantum Learn-a-Thon

**Track:** Track 07 – Qubits and Quantum Circuits Generation

**Live Website:** https://qubit-studiopirates-sooty.vercel.app/overview

**Interactive Quantum Lab:** https://qubit-studiopirates-sooty.vercel.app/quantum-lab

**GitHub Repository:** https://github.com/thebestproha/Quantum_cryptic_pirates

**YouTube Demo:** [click me](https://www.youtube.com/watch?v=-my_IeBb8ys)

---

# Qubit Studio

**From Mathematics to Quantum Circuits.**

Build Circuits. Simulate Quantum States. Explore the Future of Computing.
