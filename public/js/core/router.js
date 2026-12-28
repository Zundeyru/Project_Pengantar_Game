// Setiap layar menyediakan show(context) dan hide() dengan bentuk yang sama.
// onShow(nama) dipanggil setiap layar berganti.
export function createRouter(screens, onShow = () => {}) {
  for (const [name, screen] of Object.entries(screens)) {
    if (typeof screen.show !== "function" || typeof screen.hide !== "function") {
      throw new TypeError(`Layar "${name}" harus memiliki fungsi show() dan hide().`);
    }
  }

  let activeScreen = null;
  let activeContext;
  const history = [];

  return {
    show(name, context, options = {}) {
      const nextScreen = screens[name];
      if (!nextScreen) {
        throw new Error(`Layar "${name}" tidak terdaftar.`);
      }

      if (options.reset) {
        history.length = 0;
      } else if (activeScreen && activeScreen !== name) {
        history.push({ name: activeScreen, context: activeContext });
      }

      if (activeScreen) {
        screens[activeScreen].hide();
      }
      activeScreen = null;
      nextScreen.show(context);
      onShow(name);
      activeScreen = name;
      activeContext = context;
    },

    hide() {
      if (!activeScreen) {
        return;
      }
      screens[activeScreen].hide();
      activeScreen = null;
      activeContext = undefined;
    },

    back() {
      if (!activeScreen || history.length === 0) {
        return false;
      }

      screens[activeScreen].hide();
      const previous = history.pop();
      screens[previous.name].show(previous.context);
      onShow(previous.name);
      activeScreen = previous.name;
      activeContext = previous.context;
      return true;
    },

    current() {
      return activeScreen;
    }
  };
}
