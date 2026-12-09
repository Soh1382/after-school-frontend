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
      isSubmitting: false,
      checkoutError: "",
      checkoutBlocked: false,
      apiBase:
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1"
          ? "http://localhost:3000"
          : "https://m00984626-after-school.onrender.com",

      isLoading: false,
      loadError: "",
      searchTerm: "",
      appliedSearch: "",
      searchResultIds: null,
      isSearching: false,
      searchError: "",
      teachers: [],
      selectedTeacherId: "",
      isLoadingTeachers: false,
      teacherError: "",
      lessons: [],
    };
  },

  computed: {
    sortedLessons() {
      return [...this.visibleLessons].sort((a, b) => {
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
      return (
        this.isNameValid &&
        this.isPhoneValid &&
        this.cartCount > 0 &&
        !this.isSubmitting &&
        !this.checkoutBlocked
      );
    },

    visibleLessons() {
      let results = this.lessons;

      if (this.searchResultIds !== null) {
        results = results.filter((lesson) =>
          this.searchResultIds.includes(lesson._id),
        );
      }

      if (this.selectedTeacher) {
        results = results.filter((lesson) =>
          this.selectedTeacher.lessonIDs.includes(lesson._id),
        );
      }

      return results;
    },

    selectedTeacher() {
      return this.teachers.find(
        (teacher) => teacher._id === this.selectedTeacherId,
      );
    },

    showNoResults() {
      return (
        (this.searchResultIds !== null || this.selectedTeacherId !== "") &&
        this.sortedLessons.length === 0 &&
        !this.isSearching &&
        !this.searchError &&
        !this.isLoading &&
        !this.loadError
      );
    },
  },

  mounted() {
    this.fetchLessons();
    this.fetchTeachers();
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
      if (this.isSubmitting || this.checkoutBlocked) {
        return;
      }

      if (this.cartCount > 0) {
        this.showCart = !this.showCart;
      }
    },

    removeFromCart(item) {
      if (this.isSubmitting || this.checkoutBlocked) {
        return;
      }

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

    async checkout() {
      if (!this.canCheckout) return;

      this.isSubmitting = true;
      this.checkoutError = "";

      let orderSaved = false;

      try {
        const order = this.buildOrder();
        const response = await this.submitOrder(order);

        if (response.status === 400 || response.status === 409) {
          this.checkoutError =
            "Invalid order or insufficient availability. Please review your cart.";
          return;
        }

        if (!response.ok) {
          throw new Error("Order request failed");
        }

        orderSaved = true;

        for (const item of this.cart) {
          await this.updateLessonSpace(item);
        }

        this.completeCheckout(order);
      } catch (error) {
        console.error(error);
        this.checkoutBlocked = true;

        this.checkoutError = orderSaved
          ? "Order saved, but availability updates could not be confirmed. Do not submit again."
          : "Order status could not be confirmed. Do not submit again.";
      } finally {
        this.isSubmitting = false;
      }
    },

    async submitOrder(order) {
      return await fetch(`${this.apiBase}/orders`, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
        },

        body: JSON.stringify(order),
      });
    },

    async updateLessonSpace(item) {
      const response = await fetch(
        `${this.apiBase}/lessons/${item.lesson._id}`,
        {
          method: "PUT",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            space: item.lesson.space,
          }),
        },
      );

      if (!response.ok) {
        throw new Error("Failed to update lesson");
      }
    },

    completeCheckout(order) {
      this.orderMessage =
        "Thank you, " +
        order.name +
        "! Your order for " +
        order.spaces +
        " space(s) was submitted successfully.";

      this.cart = [];
      this.customerName = "";
      this.customerPhone = "";
      this.showCart = false;
      this.clearFilters();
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

    async searchLessons() {
      if (this.isSearching || this.isLoading || this.loadError) return;

      this.isSearching = true;
      this.searchError = "";

      try {
        const query = this.searchTerm.trim();

        const response = await fetch(
          `${this.apiBase}/lessons/search?q=${encodeURIComponent(query)}`,
        );

        if (!response.ok) {
          throw new Error("Search request failed");
        }

        const results = await response.json();

        this.searchResultIds = results.map((lesson) => lesson._id);
        this.appliedSearch = query;
      } catch (error) {
        this.searchError = "Unable to search. Please try again.";
        console.error(error);
      } finally {
        this.isSearching = false;
      }
    },

    clearSearch() {
      this.searchTerm = "";
      this.appliedSearch = "";
      this.searchResultIds = null;
      this.searchError = "";
    },

    async fetchTeachers() {
      if (this.isLoadingTeachers) return;

      this.isLoadingTeachers = true;
      this.teacherError = "";

      try {
        const response = await fetch(`${this.apiBase}/teachers`);

        if (!response.ok) {
          throw new Error("Failed to retrieve teachers");
        }

        this.teachers = await response.json();
      } catch (error) {
        console.error(error);
        this.teacherError = "Unable to load teachers.";
      } finally {
        this.isLoadingTeachers = false;
      }
    },

    clearFilters() {
      this.clearSearch();
      this.selectedTeacherId = "";
    },

    getTeacherNames(lessonId) {
      const matchingTeachers = this.teachers.filter((teacher) =>
        teacher.lessonIDs.includes(lessonId),
      );

      if (matchingTeachers.length === 0) {
        return "Not assigned";
      }

      return matchingTeachers
        .map((teacher) => teacher.firstName + " " + teacher.lastName)
        .join(", ");
    },
  },
});

app.mount("#app");
