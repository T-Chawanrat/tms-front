import { createRoot } from "react-dom/client";
import "./index.css";
import "swiper/swiper-bundle.css";
import "flatpickr/dist/flatpickr.css";
import App from "./App.tsx";
import { AppWrapper } from "./components/common/PageMeta.tsx";
import { ThemeProvider } from "./context/ThemeContext.tsx";
import { AuthProvider } from "./context/AuthContext.tsx";
import { ColumnWidthsProvider } from "./context/ColumnWidthsContext.tsx";

import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import { createTheme, ThemeProvider as MuiThemeProvider } from "@mui/material/styles";

const muiTheme = createTheme({ typography: { fontFamily: "var(--font-thai, Sarabun, sans-serif)" } });

createRoot(document.getElementById("root")!).render(
  <AuthProvider>
    <ThemeProvider>
      <MuiThemeProvider theme={muiTheme}>
      <LocalizationProvider dateAdapter={AdapterDayjs}>
        <AppWrapper>
          <ColumnWidthsProvider>
            <App />
          </ColumnWidthsProvider>
        </AppWrapper>
      </LocalizationProvider>
      </MuiThemeProvider>
    </ThemeProvider>
  </AuthProvider>
);
