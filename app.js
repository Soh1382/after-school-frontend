// Create the Vue application and define its data, computed properties and methods.
const app = Vue.createApp({
  data() {
    return {
      siteName: "AfterSchool Academy",

      // Set the default sorting attribute and order.
      sortBy: "topic",
      sortOrder: "ascending",

      // Store selected lessons and control whether the cart page is displayed.
      cart: [],
      showCart: false,

      // Store the customer details entered during checkout.
      customerName: "",
      customerPhone: "",

      // Manage order confirmation, checkout errors and submission status.
      orderMessage: "",
      isSubmitting: false,
      checkoutError: "",
      checkoutBlocked: false,

      // Use the local back-end during development and the Render server
      // when the application is hosted online.
      apiBase:
        window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1"
          ? "http://localhost:3000"
          : "https://m00984626-after-school.onrender.com",

      // Track the loading status and errors when retrieving lessons.
      isLoading: false,
      loadError: "",

      // Store the entered search term, applied search and matching lesson IDs.
      // A null value means no search filter is currently applied.
      searchTerm: "",
      appliedSearch: "",
      searchResultIds: null,
      isSearching: false,
      searchError: "",

      // Store teacher information and the currently selected teacher.
      teachers: [],
      selectedTeacherId: "",
      isLoadingTeachers: false,
      teacherError: "",

      // Store all lessons retrieved from the back-end.
      lessons: [],
    };
  },

  // Computed properties automatically update when their dependent data changes.
  computed: {
    // Sort the visible lessons without changing the original lesson array.
    sortedLessons() {
      return [...this.visibleLessons].sort((a, b) => {
        let comparison;

        // Use alphabetical comparison for text and subtraction for numbers.
        if (typeof a[this.sortBy] === "string") {
          comparison = a[this.sortBy].localeCompare(b[this.sortBy]);
        } else {
          comparison = a[this.sortBy] - b[this.sortBy];
        }

        // Reverse the comparison when descending order is selected.
        if (this.sortOrder === "ascending") {
          return comparison;
        } else {
          return -comparison;
        }
      });
    },

    // Calculate the total number of spaces selected across all cart items.
    cartCount() {
      return this.cart.reduce((total, item) => total + item.quantity, 0);
    },

    // Calculate the total cost by multiplying each lesson price by its quantity.
    cartTotal() {
      return this.cart.reduce(
        (total, item) => total + item.lesson.price * item.quantity,
        0,
      );
    },

    // Use a regular expression to check that the customer name contains
    // one or more letters without spaces, numbers or special characters.
    isNameValid() {
      return /^[A-Za-z]+$/.test(this.customerName);
    },

    // Use a regular expression to check that the phone number contains only digits.
    isPhoneValid() {
      return /^[0-9]+$/.test(this.customerPhone);
    },

    // Allow checkout only when the customer details are valid, the cart
    // contains at least one space and checkout is not processing or blocked.
    canCheckout() {
      return (
        this.isNameValid &&
        this.isPhoneValid &&
        this.cartCount > 0 &&
        !this.isSubmitting &&
        !this.checkoutBlocked
      );
    },

    // Determine which lessons should be displayed based on the active filters.
    visibleLessons() {
      let results = this.lessons;

      // Keep lessons whose IDs match the search results returned by the back-end.
      // Using the original lesson objects preserves local availability changes.
      if (this.searchResultIds !== null) {
        results = results.filter((lesson) =>
          this.searchResultIds.includes(lesson._id),
        );
      }

      // If a teacher is selected, only keep lessons assigned to that teacher.
      if (this.selectedTeacher) {
        results = results.filter((lesson) =>
          this.selectedTeacher.lessonIDs.includes(lesson._id),
        );
      }

      return results;
    },

    // Find the teacher whose unique ID matches the selected dropdown value.
    selectedTeacher() {
      return this.teachers.find(
        (teacher) => teacher._id === this.selectedTeacherId,
      );
    },

    // Display the no results message when a filter is active and no lessons
    // match, provided that lessons are not loading and no related errors exist.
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

  // Retrieve lessons and teachers automatically when the application loads.
  mounted() {
    this.fetchLessons();
    this.fetchTeachers();
  },

  methods: {
    // Add one space from the selected lesson to the shopping cart.
    addToCart(lesson) {
      // Only allow a lesson to be added when spaces are available.
      if (lesson.space > 0) {
        this.orderMessage = "";

        // Check whether the lesson is already in the cart using its unique ID.
        const existingItem = this.cart.find(
          (item) => item.lesson._id === lesson._id,
        );

        // Increase the quantity if the lesson is already in the cart.
        // Otherwise, create a new cart item with a quantity of one.
        if (existingItem) {
          existingItem.quantity++;
        } else {
          this.cart.push({
            lesson: lesson,
            quantity: 1,
          });
        }

        // Reduce the available spaces locally.
        // The database is updated later when checkout is completed.
        lesson.space--;
      }
    },

    // Switch between the lessons page and the shopping cart.
    toggleCart() {
      // Prevent navigation while checkout is processing or blocked.
      if (this.isSubmitting || this.checkoutBlocked) {
        return;
      }

      // Only allow navigation when the cart contains at least one space.
      if (this.cartCount > 0) {
        this.showCart = !this.showCart;
      }
    },

    // Remove one purchased space from the selected cart item.
    removeFromCart(item) {
      // Prevent cart changes while checkout is processing or blocked.
      if (this.isSubmitting || this.checkoutBlocked) {
        return;
      }

      // Find the position of the selected item within the cart array.
      const index = this.cart.findIndex(
        (entry) => entry.lesson._id === item.lesson._id,
      );

      // Stop the method if the item cannot be found.
      if (index === -1) {
        return;
      }

      // Restore one available space and reduce the selected quantity.
      item.lesson.space++;
      item.quantity--;

      // Remove the cart item completely when its quantity reaches zero.
      if (item.quantity === 0) {
        this.cart.splice(index, 1);
      }

      // Return to the lessons page automatically when the cart becomes empty.
      if (this.cart.length === 0) {
        this.showCart = false;
      }
    },

    // Prepare the customer details and selected lessons for the order request.
    buildOrder() {
      return {
        name: this.customerName,
        phone: this.customerPhone,

        // Repeat each lesson ID according to the number of spaces purchased.
        // The flatMap method combines these IDs into a single array.
        lessonIDs: this.cart.flatMap((item) =>
          Array(item.quantity).fill(item.lesson._id),
        ),

        // Store the total number of spaces included in the order.
        spaces: this.cartCount,
      };
    },

    // Submit the order and update lesson availability in the database.
    async checkout() {
      // Stop checkout if the customer details or cart are invalid,
      // or if another checkout attempt is already processing or blocked.
      if (!this.canCheckout) return;

      // Mark checkout as processing and clear any previous error message.
      this.isSubmitting = true;
      this.checkoutError = "";

      // Track whether the back-end has confirmed that the order was saved.
      let orderSaved = false;

      try {
        // Prepare the order and send it to the back-end.
        const order = this.buildOrder();
        const response = await this.submitOrder(order);

        // Handle invalid orders and insufficient lesson availability.
        // Allow the customer to review their cart before trying again.
        if (response.status === 400 || response.status === 409) {
          this.checkoutError =
            "Invalid order or insufficient availability. Please review your cart.";
          return;
        }

        // Treat any other unsuccessful HTTP response as a failed request.
        if (!response.ok) {
          throw new Error("Order request failed");
        }

        orderSaved = true;

        // Update the remaining spaces for each lesson in the cart.
        // Wait for each PUT request to complete before sending the next one.
        for (const item of this.cart) {
          await this.updateLessonSpace(item);
        }

        // Complete checkout once the order and all availability updates succeed.
        this.completeCheckout(order);
      } catch (error) {
        console.error(error);

        // Block further checkout attempts because the order may have
        // already been saved, even if a later request failed.
        this.checkoutBlocked = true;

        // Display a different error depending on whether the order
        // was confirmed as saved before the failure occurred.
        this.checkoutError = orderSaved
          ? "Order saved, but availability updates could not be confirmed. Do not submit again."
          : "Order status could not be confirmed. Do not submit again.";
      } finally {
        // Reset the processing status whether checkout succeeds or fails.
        this.isSubmitting = false;
      }
    },

    // Send a POST request to create a new order in the database.
    async submitOrder(order) {
      return await fetch(`${this.apiBase}/orders`, {
        method: "POST",

        // Inform the server that the request body contains JSON data.
        headers: {
          "Content-Type": "application/json",
        },

        // Convert the JavaScript order object into a JSON string.
        body: JSON.stringify(order),
      });
    },

    // Send a PUT request to update the available spaces for a specific lesson.
    async updateLessonSpace(item) {
      const response = await fetch(
        `${this.apiBase}/lessons/${item.lesson._id}`,
        {
          method: "PUT",

          headers: {
            "Content-Type": "application/json",
          },

          // Send the new remaining availability rather than the amount purchased.
          body: JSON.stringify({
            space: item.lesson.space,
          }),
        },
      );

      // Throw an error if the server fails to confirm the update.
      // This allows the checkout method to handle the failure.
      if (!response.ok) {
        throw new Error("Failed to update lesson");
      }
    },

    // Display the order confirmation and reset the application after checkout.
    completeCheckout(order) {
      this.orderMessage =
        "Thank you, " +
        order.name +
        "! Your order for " +
        order.spaces +
        " space(s) was submitted successfully.";

      // Empty the cart, clear the customer details and return to the lessons page.
      this.cart = [];
      this.customerName = "";
      this.customerPhone = "";
      this.showCart = false;

      // Reset the search and teacher filters so all lessons are displayed again.
      this.clearFilters();
    },

    // Retrieve all lessons from the back-end using a GET request.
    async fetchLessons() {
      // Display the loading message and clear any previous loading error.
      this.isLoading = true;
      this.loadError = "";

      try {
        const response = await fetch(`${this.apiBase}/lessons`);

        // Check whether the server returned a successful response.
        if (!response.ok) {
          throw new Error("Failed to retrieve lessons");
        }

        // Convert the JSON response into JavaScript data and store the lessons.
        this.lessons = await response.json();
      } catch (error) {
        console.error(error);

        // Display a message if the lessons cannot be retrieved.
        this.loadError = "Unable to load lessons. Please try again.";
      } finally {
        // Hide the loading message when the request finishes.
        this.isLoading = false;
      }
    },

    // Send the search term to the back-end for server-side searching.
    async searchLessons() {
      // Prevent overlapping search requests and searching before lessons
      // have been loaded successfully.
      if (this.isSearching || this.isLoading || this.loadError) return;

      this.isSearching = true;
      this.searchError = "";

      try {
        // Remove unnecessary spaces from the beginning and end of the search term.
        const query = this.searchTerm.trim();

        // Encode the search term so special characters can be safely
        // included in the URL query parameter.
        const response = await fetch(
          `${this.apiBase}/lessons/search?q=${encodeURIComponent(query)}`,
        );

        if (!response.ok) {
          throw new Error("Search request failed");
        }

        const results = await response.json();

        // Store only the matching lesson IDs instead of replacing the lesson array.
        // This preserves any local availability changes made through the cart.
        this.searchResultIds = results.map((lesson) => lesson._id);

        // Store the search term that produced the current results.
        this.appliedSearch = query;
      } catch (error) {
        this.searchError = "Unable to search. Please try again.";
        console.error(error);
      } finally {
        // Mark the search as finished whether it succeeds or fails.
        this.isSearching = false;
      }
    },

    // Remove the active search filter and clear any search error.
    clearSearch() {
      this.searchTerm = "";
      this.appliedSearch = "";

      // A null value means that lessons are no longer filtered by search results.
      this.searchResultIds = null;
      this.searchError = "";
    },

    // Retrieve all teachers from the back-end using a GET request.
    async fetchTeachers() {
      // Prevent another teacher request while one is already processing.
      if (this.isLoadingTeachers) return;

      this.isLoadingTeachers = true;
      this.teacherError = "";

      try {
        const response = await fetch(`${this.apiBase}/teachers`);

        if (!response.ok) {
          throw new Error("Failed to retrieve teachers");
        }

        // Store the teacher documents returned by the back-end.
        // Their lesson IDs are used to associate teachers with lessons.
        this.teachers = await response.json();
      } catch (error) {
        console.error(error);
        this.teacherError = "Unable to load teachers.";
      } finally {
        // Reset the teacher loading status when the request finishes.
        this.isLoadingTeachers = false;
      }
    },

    // Reset both the search filter and the selected teacher.
    clearFilters() {
      this.clearSearch();

      // An empty teacher ID represents the All Teachers option.
      this.selectedTeacherId = "";
    },

    // Find and return the names of all teachers assigned to a specific lesson.
    getTeacherNames(lessonId) {
      // Filter the teachers by checking whether their lesson IDs include
      // the supplied lesson ID.
      const matchingTeachers = this.teachers.filter((teacher) =>
        teacher.lessonIDs.includes(lessonId),
      );

      // Return a default message if no teacher is assigned to the lesson.
      if (matchingTeachers.length === 0) {
        return "Not assigned";
      }

      // Combine each teacher's first and last name.
      // Separate multiple teacher names with a comma and a space.
      return matchingTeachers
        .map((teacher) => teacher.firstName + " " + teacher.lastName)
        .join(", ");
    },
  },
});

// Mount the Vue application to the element with the app ID in index.html.
app.mount("#app");
