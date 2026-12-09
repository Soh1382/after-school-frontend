const app = Vue.createApp({
  data() {
    return {
      siteName: "AfterSchool Academy",
      sortBy: "topic",
      sortOrder: "ascending",
      cart: [],
      showCart: false,
      customerName: "",
      customerPhone: "",
      orderMessage: "",
      apiBase: "http://localhost:3000",
      isLoading: false,
      loadError: "",
      lessons: [],
    };
  },

  computed: {
    sortedLessons() {
      return [...this.lessons].sort((a, b) => {
        let comparison;

        if (typeof a[this.sortBy] === "string") {
          comparison = a[this.sortBy].localeCompare(b[this.sortBy]);
        } else {
          comparison = a[this.sortBy] - b[this.sortBy];
        }

        if (this.sortOrder === "ascending") {
          return comparison;
        } else {
          return -comparison;
        }
      });
    },

    cartCount() {
      return this.cart.reduce((total, item) => total + item.quantity, 0);
    },

    cartTotal() {
      return this.cart.reduce(
        (total, item) => total + item.lesson.price * item.quantity,
        0,
      );
    },

    isNameValid() {
      return /^[A-Za-z]+$/.test(this.customerName);
    },

    isPhoneValid() {
      return /^[0-9]+$/.test(this.customerPhone);
    },

    canCheckout() {
      return this.isNameValid && this.isPhoneValid && this.cartCount > 0;
    },
  },

  mounted() {
    this.fetchLessons();
  },

  methods: {
    addToCart(lesson) {
      if (lesson.space > 0) {
        this.orderMessage = "";
        const existingItem = this.cart.find(
          (item) => item.lesson._id === lesson._id,
        );

        if (existingItem) {
          existingItem.quantity++;
        } else {
          this.cart.push({
            lesson: lesson,
            quantity: 1,
          });
        }

        lesson.space--;
      }
    },

    toggleCart() {
      if (this.cartCount > 0) {
        this.showCart = !this.showCart;
      }
    },

    removeFromCart(item) {
      const index = this.cart.findIndex(
        (entry) => entry.lesson._id === item.lesson._id,
      );

      if (index === -1) {
        return;
      }

      item.lesson.space++;
      item.quantity--;

      if (item.quantity === 0) {
        this.cart.splice(index, 1);
      }

      if (this.cart.length === 0) {
        this.showCart = false;
      }
    },

    buildOrder() {
      return {
        name: this.customerName,
        phone: this.customerPhone,

        lessonIDs: this.cart.flatMap((item) =>
          Array(item.quantity).fill(item.lesson._id),
        ),

        spaces: this.cartCount,
      };
    },

    checkout() {
      if (!this.canCheckout) {
        return;
      }

      const order = this.buildOrder();

      this.orderMessage =
        "Thank you, " +
        order.name +
        "! Your order for " +
        order.spaces +
        " space(s) was successful.";

      this.cart = [];
      this.customerName = "";
      this.customerPhone = "";
      this.showCart = false;
    },

    async fetchLessons() {
      this.isLoading = true;
      this.loadError = "";

      try {
        const response = await fetch(`${this.apiBase}/lessons`);

        if (!response.ok) {
          throw new Error("Failed to retrieve lessons");
        }

        this.lessons = await response.json();
      } catch (error) {
        console.error(error);

        this.loadError = "Unable to load lessons. Please try again.";
      } finally {
        this.isLoading = false;
      }
    },
  },
});

app.mount("#app");
