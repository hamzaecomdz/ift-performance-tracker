class TodoDashboard {
    constructor() {
        this.todos = [];
        this.storageKey = 'todos_data';
        this.init();
    }

    init() {
        this.loadTodos();
        this.setupEventListeners();
        this.render();
    }

    setupEventListeners() {
        const addBtn = document.getElementById('add-btn');
        const todoInput = document.getElementById('todo-input');

        addBtn.addEventListener('click', () => this.addTodo());
        todoInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                this.addTodo();
            }
        });
    }

    loadTodos() {
        try {
            const stored = localStorage.getItem(this.storageKey);
            if (stored) {
                this.todos = JSON.parse(stored);
            }
        } catch (error) {
            console.error('Error loading todos:', error);
            this.todos = [];
        }
    }

    saveTodos() {
        try {
            localStorage.setItem(this.storageKey, JSON.stringify(this.todos));
        } catch (error) {
            console.error('Error saving todos:', error);
        }
    }

    addTodo() {
        const input = document.getElementById('todo-input');
        const text = input.value.trim();

        if (!text) {
            this.showToast('Please enter a todo item', 'error');
            return;
        }

        const todo = {
            id: Date.now(),
            text: text,
            completed: false,
            createdAt: new Date().toISOString()
        };

        this.todos.unshift(todo);
        this.saveTodos();
        this.render();
        input.value = '';
        input.focus();
        this.showToast('Todo added successfully!');
    }

    toggleTodo(id) {
        const todo = this.todos.find(t => t.id === id);
        if (todo) {
            todo.completed = !todo.completed;
            this.saveTodos();
            this.render();
            const message = todo.completed ? 'Todo marked as complete!' : 'Todo marked as pending!';
            this.showToast(message);
        }
    }

    deleteTodo(id) {
        this.todos = this.todos.filter(t => t.id !== id);
        this.saveTodos();
        this.render();
        this.showToast('Todo deleted!');
    }

    updateStats() {
        const totalCount = this.todos.length;
        const completedCount = this.todos.filter(t => t.completed).length;
        const pendingCount = totalCount - completedCount;

        document.getElementById('total-count').textContent = totalCount;
        document.getElementById('completed-count').textContent = completedCount;
        document.getElementById('pending-count').textContent = pendingCount;
    }

    render() {
        this.updateStats();
        this.renderTodos();
    }

    renderTodos() {
        const container = document.getElementById('todos-container');

        if (this.todos.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📭</div>
                    <p class="text-gray-400">No todos yet. Create one to get started!</p>
                </div>
            `;
            return;
        }

        container.innerHTML = `
            <div class="space-y-3">
                ${this.todos.map(todo => this.createTodoElement(todo)).join('')}
            </div>
        `;

        this.todos.forEach(todo => {
            const checkbox = document.getElementById(`checkbox-${todo.id}`);
            const deleteBtn = document.getElementById(`delete-${todo.id}`);

            if (checkbox) {
                checkbox.addEventListener('change', () => this.toggleTodo(todo.id));
            }

            if (deleteBtn) {
                deleteBtn.addEventListener('click', () => this.deleteTodo(todo.id));
            }
        });
    }

    createTodoElement(todo) {
        const completedClass = todo.completed ? 'completed' : '';
        const checkedAttr = todo.completed ? 'checked' : '';

        return `
            <div class="todo-item ${completedClass}">
                <input 
                    type="checkbox" 
                    id="checkbox-${todo.id}" 
                    class="todo-checkbox"
                    ${checkedAttr}
                    aria-label="Toggle todo completion"
                >
                <span class="todo-text" title="${todo.text}">${this.escapeHtml(todo.text)}</span>
                <button 
                    id="delete-${todo.id}" 
                    class="todo-delete-btn"
                    aria-label="Delete todo"
                >
                    Delete
                </button>
            </div>
        `;
    }

    escapeHtml(text) {
        const map = {
            '&': '&amp;',
            '<': '&lt;',
            '>': '&gt;',
            '"': '&quot;',
            "'": '&#039;'
        };
        return text.replace(/[&<>"']/g, m => map[m]);
    }

    showToast(message, type = 'success') {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.className = 'fixed bottom-5 right-5 text-white py-2 px-4 rounded-lg shadow-lg';

        if (type === 'success') {
            toast.classList.add('bg-green-500');
        } else if (type === 'error') {
            toast.classList.add('bg-red-500');
        }

        toast.classList.remove('hidden');

        setTimeout(() => {
            toast.classList.add('hidden');
        }, 3000);
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.todoDashboard = new TodoDashboard();
});
