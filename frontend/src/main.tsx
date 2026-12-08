import "@fontsource-variable/geist";
import "@fontsource-variable/geist-mono";
import "@fontsource-variable/geist-pixel";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter, Route, Routes } from "react-router-dom";
import { Encabezado, Pie } from "./components";
import { ProveedorAvisos } from "./lib/avisos";
import { ProveedorWallet } from "./lib/wallet";
import Campamento from "./paginas/Campamento";
import Crear from "./paginas/Crear";
import Detalle from "./paginas/Detalle";
import Inicio from "./paginas/Inicio";
import Transparencia from "./paginas/Transparencia";
import "./styles.css";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <ProveedorWallet>
      <ProveedorAvisos>
      <HashRouter>
        <Encabezado />
        <main>
          <Routes>
            <Route path="/" element={<Inicio />} />
            <Route path="/crear" element={<Crear />} />
            <Route path="/vaca/:id" element={<Detalle />} />
            <Route path="/transparencia" element={<Transparencia />} />
            <Route path="/campamento" element={<Campamento />} />
          </Routes>
        </main>
        <Pie />
      </HashRouter>
      </ProveedorAvisos>
    </ProveedorWallet>
  </StrictMode>,
);
